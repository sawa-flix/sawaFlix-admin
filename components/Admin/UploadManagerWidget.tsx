'use client';

import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Film, Pause, Play, RotateCcw, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useUploadManager, UploadUiState } from '@/contexts/UploadManagerContext';

function formatBytes(bytes: number) {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

function UploadRow({ upload }: { upload: UploadUiState }) {
  const { pauseUpload, resumeUpload, cancelUpload, dismissUpload } = useUploadManager();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reselectError, setReselectError] = useState<string | null>(null);

  const pct = upload.fileSize > 0 ? Math.min(100, Math.round((upload.progressBytes / upload.fileSize) * 100)) : 0;

  const handleReselect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setReselectError(null);
      await resumeUpload(upload.sessionId, file);
    } catch (err: any) {
      setReselectError(err?.message || 'Could not resume with that file.');
    }
  };

  return (
    <div className="px-4 py-3 border-b border-slate-100 last:border-b-0">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
          <Film size={14} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-800 truncate">{upload.fileName}</p>
          <p className="text-[11px] text-slate-400">
            {formatBytes(upload.progressBytes)} / {formatBytes(upload.fileSize)}
            {upload.status === 'uploading' && ` · ${pct}%`}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {upload.status === 'uploading' && (
            <button onClick={() => pauseUpload(upload.sessionId)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer" title="Pause">
              <Pause size={14} />
            </button>
          )}
          {upload.status === 'paused' && (
            <button
              onClick={() => resumeUpload(upload.sessionId).catch(() => fileInputRef.current?.click())}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
              title="Resume"
            >
              <Play size={14} />
            </button>
          )}
          {(upload.status === 'needs-reselect' || upload.status === 'error') && (
            <button onClick={() => fileInputRef.current?.click()} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer" title="Select file to resume">
              <RotateCcw size={14} />
            </button>
          )}
          {upload.status === 'completed' ? (
            <button onClick={() => dismissUpload(upload.sessionId)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer" title="Dismiss">
              <X size={14} />
            </button>
          ) : (
            <button onClick={() => cancelUpload(upload.sessionId)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer" title="Cancel">
              <X size={14} />
            </button>
          )}
        </div>
        <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={handleReselect} />
      </div>

      <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${upload.status === 'error' ? 'bg-rose-400' : upload.status === 'completed' ? 'bg-emerald-500' : 'bg-slate-900'}`}
          style={{ width: `${upload.status === 'completed' ? 100 : pct}%` }}
        />
      </div>

      {upload.status === 'completed' && (
        <p className="mt-1.5 text-[11px] text-emerald-600 flex items-center gap-1"><CheckCircle2 size={12} /> Uploaded — sent for processing</p>
      )}
      {upload.status === 'paused' && (
        <p className="mt-1.5 text-[11px] text-amber-600">Paused</p>
      )}
      {upload.status === 'needs-reselect' && (
        <p className="mt-1.5 text-[11px] text-amber-600">Interrupted — select the same file to continue (already-uploaded parts won't be resent)</p>
      )}
      {upload.status === 'error' && (
        <p className="mt-1.5 text-[11px] text-rose-600">{upload.errorMessage || 'Upload failed'} — select the file again to retry</p>
      )}
      {reselectError && <p className="mt-1 text-[11px] text-rose-600">{reselectError}</p>}
    </div>
  );
}

export default function UploadManagerWidget() {
  const { uploads } = useUploadManager();
  const [collapsed, setCollapsed] = useState(false);

  if (uploads.length === 0) return null;

  const activeCount = uploads.filter((u) => u.status === 'uploading').length;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-900 text-white cursor-pointer"
      >
        <span className="text-xs font-bold">
          {activeCount > 0 ? `Uploading ${activeCount} file${activeCount > 1 ? 's' : ''}…` : `${uploads.length} upload${uploads.length > 1 ? 's' : ''}`}
        </span>
        {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {!collapsed && (
        <div className="max-h-80 overflow-y-auto">
          {uploads.map((u) => (
            <UploadRow key={u.sessionId} upload={u} />
          ))}
        </div>
      )}
    </div>
  );
}
