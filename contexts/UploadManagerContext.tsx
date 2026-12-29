'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  UploadSession,
  deleteSession,
  fingerprintFile,
  getAllSessions,
  getSession,
  saveSession,
  sessionFingerprint,
} from '@/utils/uploadSessionStore';
import {
  abortMultipartUpload,
  completeMultipartUpload,
  confirmUpload,
  getPartUploadUrls,
  initMultipartUpload,
  listUploadedParts,
  uploadPart,
} from '@/services/multipartUploadService';
import { useAdminNotifications } from './AdminNotificationContext';

export type UploadUiStatus = 'uploading' | 'paused' | 'completed' | 'error' | 'needs-reselect';

export interface UploadUiState {
  sessionId: string;
  fileName: string;
  fileSize: number;
  progressBytes: number;
  status: UploadUiStatus;
  errorMessage?: string;
}

interface UploadManagerContextValue {
  uploads: UploadUiState[];
  startUpload: (file: File, metadata: Record<string, any>) => Promise<string>;
  pauseUpload: (sessionId: string) => void;
  resumeUpload: (sessionId: string, file?: File) => Promise<void>;
  cancelUpload: (sessionId: string) => Promise<void>;
  dismissUpload: (sessionId: string) => Promise<void>;
  // Increments every time an upload finishes successfully. A page showing content
  // lists (e.g. the Uploaded Media feed) can watch this to know when to refetch —
  // without it, a background upload that completes while you're on a different page
  // never gets reflected until you manually refresh, since nothing else tells an
  // already-mounted list to reload.
  completionTick: number;
}

const UploadManagerContext = createContext<UploadManagerContextValue | null>(null);

const PART_URL_BATCH_SIZE = 10;
const PART_CONCURRENCY = 3;

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      resolve(video.duration || 0);
    };
    video.onerror = () => {
      window.URL.revokeObjectURL(video.src);
      resolve(0);
    };
    video.src = window.URL.createObjectURL(file);
  });
}

export function UploadManagerProvider({ children }: { children: React.ReactNode }) {
  const [uiMap, setUiMap] = useState<Record<string, UploadUiState>>({});
  const [completionTick, setCompletionTick] = useState(0);
  const controllersRef = useRef<Record<string, AbortController>>({});
  const filesRef = useRef<Record<string, File>>({});
  const { addNotification } = useAdminNotifications();

  const patch = useCallback((sessionId: string, patch: Partial<UploadUiState>) => {
    setUiMap((prev) => ({
      ...prev,
      [sessionId]: { ...(prev[sessionId] as UploadUiState), sessionId, ...patch },
    }));
  }, []);

  // Load whatever upload sessions survived a reload. Anything not completed and not
  // currently backed by an in-memory File (i.e. the tab was closed, not just paused
  // by the user) needs the user to re-select the file before it can continue.
  useEffect(() => {
    (async () => {
      const sessions = await getAllSessions();
      setUiMap((prev) => {
        const next = { ...prev };
        for (const s of sessions) {
          if (s.status === 'completed') continue;
          if (next[s.sessionId]) continue;
          const doneBytes = Object.values(s.completedParts).reduce((a, p) => a + p.size, 0);
          next[s.sessionId] = {
            sessionId: s.sessionId,
            fileName: s.fileName,
            fileSize: s.fileSize,
            progressBytes: doneBytes,
            status: filesRef.current[s.sessionId] ? (s.status as UploadUiStatus) : 'needs-reselect',
            errorMessage: s.errorMessage,
          };
        }
        return next;
      });
    })();
  }, []);

  const runUpload = useCallback(
    async (sessionId: string, file: File, controller: AbortController) => {
      try {
        let session = await getSessionOrThrow(sessionId);

        // R2 is the source of truth for what's already landed — a stale/lost local
        // record must never cause a part to be skipped or double-counted.
        const uploaded = await listUploadedParts(session.objectKey, session.uploadId);
        const completedParts: UploadSession['completedParts'] = {};
        for (const p of uploaded) completedParts[p.partNumber] = { etag: p.etag, size: p.size };
        session = { ...session, completedParts, status: 'uploading', updatedAt: Date.now() };
        await saveSession(session);

        const partProgress = new Map<number, number>();
        const recompute = () => {
          const done = Object.values(session.completedParts).reduce((a, p) => a + p.size, 0);
          const inflight = Array.from(partProgress.values()).reduce((a, b) => a + b, 0);
          patch(sessionId, { progressBytes: done + inflight, status: 'uploading' });
        };
        recompute();

        const missing: number[] = [];
        for (let i = 1; i <= session.totalParts; i++) {
          if (!session.completedParts[i]) missing.push(i);
        }

        let cursor = 0;
        while (cursor < missing.length) {
          if (controller.signal.aborted) return;
          const batch = missing.slice(cursor, cursor + PART_URL_BATCH_SIZE);
          const urls = await getPartUploadUrls(session.objectKey, session.uploadId, batch);
          const urlByPart = new Map(urls.map((u) => [u.partNumber, u.url]));

          let batchCursor = 0;
          const worker = async () => {
            while (batchCursor < batch.length) {
              if (controller.signal.aborted) return;
              const partNumber = batch[batchCursor++];
              const start = (partNumber - 1) * session.chunkSize;
              const end = Math.min(start + session.chunkSize, session.fileSize);
              const blob = file.slice(start, end);
              const url = urlByPart.get(partNumber);
              if (!url) continue;

              partProgress.set(partNumber, 0);
              const etag = await uploadPart(
                url,
                blob,
                (loaded) => {
                  partProgress.set(partNumber, loaded);
                  recompute();
                },
                controller.signal
              );
              partProgress.delete(partNumber);
              session.completedParts[partNumber] = { etag, size: end - start };
              session.updatedAt = Date.now();
              await saveSession(session);
              recompute();
            }
          };

          await Promise.all(Array.from({ length: Math.min(PART_CONCURRENCY, batch.length) }, worker));
          cursor += PART_URL_BATCH_SIZE;
        }

        if (controller.signal.aborted) return;

        patch(sessionId, { status: 'uploading', progressBytes: session.fileSize });
        const parts = Object.entries(session.completedParts).map(([partNumber, p]) => ({
          partNumber: Number(partNumber),
          etag: p.etag,
        }));
        await completeMultipartUpload(session.objectKey, session.uploadId, parts);
        await confirmUpload(session.videoId, session.metadata);

        session.status = 'completed';
        await saveSession(session);
        patch(sessionId, { status: 'completed', progressBytes: session.fileSize });
        setCompletionTick((t) => t + 1);
        addNotification({
          type: 'approved',
          title: 'Upload complete',
          message: `"${session.fileName}" finished uploading and was sent for processing.`,
        });
        delete filesRef.current[sessionId];
        delete controllersRef.current[sessionId];
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // user-initiated pause, not a failure
        console.error('[UploadManager] Upload failed:', err);
        const session = await getSession(sessionId);
        if (session) {
          session.status = 'error';
          session.errorMessage = err?.message || 'Upload failed';
          await saveSession(session);
        }
        patch(sessionId, { status: 'error', errorMessage: err?.message || 'Upload failed' });
        addNotification({
          type: 'rejected',
          title: 'Upload failed',
          message: err?.message || 'Something went wrong while uploading.',
        });
      }
    },
    [addNotification, patch]
  );

  const startUpload = useCallback(
    async (file: File, metadata: Record<string, any>) => {
      const duration = await getVideoDuration(file);
      const init = await initMultipartUpload(file.name, file.type, file.size);
      const sessionId = crypto.randomUUID();
      const session: UploadSession = {
        sessionId,
        videoId: String(init.videoId),
        objectKey: init.objectKey,
        uploadId: init.uploadId,
        fileName: file.name,
        fileSize: file.size,
        fileLastModified: file.lastModified,
        contentType: file.type,
        chunkSize: init.chunkSize,
        totalParts: init.totalParts,
        completedParts: {},
        metadata: { ...metadata, duration: Math.round(duration) },
        status: 'uploading',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveSession(session);
      filesRef.current[sessionId] = file;
      patch(sessionId, {
        sessionId,
        fileName: file.name,
        fileSize: file.size,
        progressBytes: 0,
        status: 'uploading',
      });

      const controller = new AbortController();
      controllersRef.current[sessionId] = controller;
      void runUpload(sessionId, file, controller);

      return sessionId;
    },
    [patch, runUpload]
  );

  const pauseUpload = useCallback(
    (sessionId: string) => {
      controllersRef.current[sessionId]?.abort();
      delete controllersRef.current[sessionId];
      patch(sessionId, { status: 'paused' });
      (async () => {
        const session = await getSession(sessionId);
        if (session) {
          session.status = 'paused';
          await saveSession(session);
        }
      })();
    },
    [patch]
  );

  const resumeUpload = useCallback(
    async (sessionId: string, file?: File) => {
      const resolvedFile = file ?? filesRef.current[sessionId];
      if (!resolvedFile) {
        throw new Error('Select the file again to resume this upload.');
      }
      const session = await getSessionOrThrow(sessionId);
      if (sessionFingerprint(session) !== fingerprintFile(resolvedFile)) {
        throw new Error('That file doesn’t match the one this upload was started with (name/size/date differ).');
      }
      filesRef.current[sessionId] = resolvedFile;
      const controller = new AbortController();
      controllersRef.current[sessionId] = controller;
      patch(sessionId, { status: 'uploading', errorMessage: undefined });
      void runUpload(sessionId, resolvedFile, controller);
    },
    [patch, runUpload]
  );

  const cancelUpload = useCallback(async (sessionId: string) => {
    controllersRef.current[sessionId]?.abort();
    delete controllersRef.current[sessionId];
    delete filesRef.current[sessionId];
    const session = await getSession(sessionId);
    if (session) {
      await abortMultipartUpload(session.objectKey, session.uploadId, session.videoId);
    }
    await deleteSession(sessionId);
    setUiMap((prev) => {
      const next = { ...prev };
      delete next[sessionId];
      return next;
    });
  }, []);

  const dismissUpload = useCallback(async (sessionId: string) => {
    controllersRef.current[sessionId]?.abort();
    delete controllersRef.current[sessionId];
    delete filesRef.current[sessionId];
    await deleteSession(sessionId);
    setUiMap((prev) => {
      const next = { ...prev };
      delete next[sessionId];
      return next;
    });
  }, []);

  const value: UploadManagerContextValue = {
    uploads: Object.values(uiMap),
    startUpload,
    pauseUpload,
    resumeUpload,
    cancelUpload,
    dismissUpload,
    completionTick,
  };

  return <UploadManagerContext.Provider value={value}>{children}</UploadManagerContext.Provider>;
}

async function getSessionOrThrow(sessionId: string) {
  const session = await getSession(sessionId);
  if (!session) throw new Error('Upload session no longer exists.');
  return session;
}

export function useUploadManager() {
  const ctx = useContext(UploadManagerContext);
  if (!ctx) throw new Error('useUploadManager must be used within an UploadManagerProvider');
  return ctx;
}
