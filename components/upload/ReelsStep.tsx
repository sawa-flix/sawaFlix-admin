'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Film, ArrowLeft, ArrowRight } from 'lucide-react';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import { generateFilmstrip } from '@/utils/videoFilmstrip';
import { ReelEditor, ReelCut } from './ReelEditor';

// Matches the backend's own threshold/default in upload.controller.ts
// (REEL_THRESHOLD_SECONDS / DEFAULT_REEL_LENGTH_SECONDS) — kept in sync manually
// since this is a small, stable product rule, not worth a shared-package round trip.
const REEL_THRESHOLD_SECONDS = 120;
const TARGET_CLIP_SECONDS = 50;

// What actually gets sent to the backend: a time range into the SAME video, not a
// separate file. {title, startSec, endSec} is the server's confirm-payload shape.
export interface ReelsStepData {
  reels: Array<{ title: string; startSec: number; endSec: number }>;
}

interface ReelsStepProps {
  file: File | null;
  onNext: (data: ReelsStepData) => void;
  onBack: () => void;
}

/**
 * Evenly divides the source into ~50s reels. Real auto-reel splitting would land
 * cuts on detected silences instead of fixed intervals — this is the "default"
 * version a creator gets for free without customizing anything.
 */
function suggestCuts(duration: number): Array<{ start: number; end: number }> {
  const count = Math.max(1, Math.round(duration / TARGET_CLIP_SECONDS));
  const cuts: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < count; i++) {
    const start = (duration * i) / count;
    const end = i === count - 1 ? duration : (duration * (i + 1)) / count;
    cuts.push({ start, end });
  }
  return cuts;
}

function toPayload(reels: ReelCut[]): ReelsStepData['reels'] {
  return reels
    .filter((r) => r.keep)
    .map((r) => ({ title: r.title, startSec: r.start, endSec: r.end }));
}

export function ReelsStep({ file, onNext, onBack }: ReelsStepProps) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [filmstrip, setFilmstrip] = useState<string[]>([]);
  const [reels, setReels] = useState<ReelCut[]>([]);

  const videoUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    if (!file) {
      setStatus('error');
      setErrorMsg('No video file to generate reels from.');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setStatus('loading');
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.src = videoUrl;
        const dur = await new Promise<number>((resolve, reject) => {
          probe.onloadedmetadata = () => resolve(probe.duration);
          probe.onerror = () => reject(new Error('Could not read this video file.'));
        });
        if (cancelled) return;

        // Under 2 minutes never needs splitting — skip straight through with no UI.
        // The backend applies this exact same threshold independently, so this is
        // purely to avoid flashing an unnecessary screen, not a decision the server relies on.
        if (dur < REEL_THRESHOLD_SECONDS) {
          onNext({ reels: [] });
          return;
        }

        const frames = await generateFilmstrip(file, 12);
        if (cancelled) return;

        const cuts = suggestCuts(dur);
        setDuration(dur);
        setFilmstrip(frames);
        setReels(
          cuts.map((c, i) => ({
            id: `reel-${i}`,
            title: cuts.length === 1 ? (file.name.replace(/\.[^/.]+$/, '') || 'Full video') : `Reel ${i + 1}`,
            suggestedStart: c.start,
            suggestedEnd: c.end,
            start: c.start,
            end: c.end,
            keep: true,
          }))
        );
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        console.error('Reel generation preview failed:', err);
        setErrorMsg(err instanceof Error ? err.message : 'Something went wrong generating reels.');
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const updateReel = (id: string, patch: Partial<ReelCut>) => {
    setReels((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const keptCount = reels.filter((r) => r.keep).length;

  if (status === 'loading') {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-center">
        <SawaflixLoader size={56} />
        <h3 className="text-sm font-bold text-slate-900 mt-5">Creating reels from your video…</h3>
        <p className="text-xs text-slate-500 mt-1.5 max-w-xs">
          We&apos;re splitting this into shorter clips you can review and trim before anything is published.
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mb-3">
          <Film size={22} />
        </div>
        <h3 className="text-sm font-bold text-slate-900">Couldn&apos;t generate reels</h3>
        <p className="text-xs text-slate-500 mt-1.5 max-w-xs">
          {errorMsg} This usually means your browser can&apos;t preview this file&apos;s format/codec locally —
          it doesn&apos;t mean the upload itself will fail. You can skip this step; the original file still
          uploads and processes normally.
        </p>
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft size={13} /> Go back
          </button>
          <button
            type="button"
            onClick={() => onNext({ reels: [] })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Skip reels, continue upload <ArrowRight size={13} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-red-50 text-red-500 flex items-center justify-center shrink-0">
          <Film size={16} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Review your reels</h3>
          <p className="text-xs text-slate-500">
            {reels.length === 1
              ? 'This video is short enough to publish as one piece — adjust the trim if you want to tighten it.'
              : `We suggest ${reels.length} reels. Drag the handles to adjust any cut, or discard the ones you don't want.`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reels.map((reel) => (
          <ReelEditor
            key={reel.id}
            videoUrl={videoUrl}
            sourceDuration={duration}
            filmstrip={filmstrip}
            reel={reel}
            onChange={(patch) => updateReel(reel.id, patch)}
          />
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft size={13} /> Back
        </button>
        <button
          type="button"
          onClick={() => onNext({ reels: toPayload(reels) })}
          disabled={keptCount === 0}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue with {keptCount} {keptCount === 1 ? 'reel' : 'reels'} <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );
}
