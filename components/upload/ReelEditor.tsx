'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as Slider from '@radix-ui/react-slider';
import { Play, Pause, RotateCcw, Check, Trash2 } from 'lucide-react';

export interface ReelCut {
  id: string;
  title: string;
  /** Suggested by the (future) auto-reel pipeline — used by "Reset to auto-cut". */
  suggestedStart: number;
  suggestedEnd: number;
  start: number;
  end: number;
  keep: boolean;
}

interface ReelEditorProps {
  videoUrl: string;
  sourceDuration: number;
  filmstrip: string[];
  reel: ReelCut;
  onChange: (next: Partial<ReelCut>) => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function ReelEditor({ videoUrl, sourceDuration, filmstrip, reel, onChange }: ReelEditorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(reel.start);

  const clipDuration = reel.end - reel.start;
  const isAtAutoCut = reel.start === reel.suggestedStart && reel.end === reel.suggestedEnd;

  // Keep the <video> scrubbed to the trim range: jump back to `start`
  // whenever playback reaches `end`, and whenever the handles move.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onTimeUpdate = () => {
      setPlayhead(video.currentTime);
      if (video.currentTime >= reel.end) {
        video.currentTime = reel.start;
        video.pause();
        setIsPlaying(false);
      }
    };
    video.addEventListener('timeupdate', onTimeUpdate);
    return () => video.removeEventListener('timeupdate', onTimeUpdate);
  }, [reel.start, reel.end]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // If the trim range moved outside the current playhead, snap back in.
    if (video.currentTime < reel.start || video.currentTime > reel.end) {
      video.currentTime = reel.start;
      setPlayhead(reel.start);
    }
  }, [reel.start, reel.end]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      if (video.currentTime < reel.start || video.currentTime >= reel.end) {
        video.currentTime = reel.start;
      }
      video.play();
      setIsPlaying(true);
    }
  };

  const playheadPct = sourceDuration > 0 ? (playhead / sourceDuration) * 100 : 0;

  return (
    <div className={`rounded-2xl border p-4 space-y-4 transition-colors ${reel.keep ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200/70 opacity-70'}`}>
      {/* Title row */}
      <div className="flex items-center justify-between gap-3">
        <input
          value={reel.title}
          onChange={(e) => onChange({ title: e.target.value })}
          disabled={!reel.keep}
          className="text-sm font-bold text-slate-900 bg-transparent border-none focus:outline-none focus:ring-0 px-0 py-0 min-w-0 flex-1 disabled:text-slate-400"
        />
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onChange({ keep: !reel.keep })}
            title={reel.keep ? 'Discard this reel' : 'Keep this reel'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              reel.keep ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50' : 'text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            {reel.keep ? <Trash2 size={14} /> : <Check size={14} />}
          </button>
        </div>
      </div>

      {reel.keep && (
        <>
          {/* Preview player */}
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-950">
            <video ref={videoRef} src={videoUrl} className="w-full h-full object-contain" playsInline muted={false} />
            <button
              type="button"
              onClick={togglePlay}
              className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/20 transition-colors group cursor-pointer"
            >
              <span className="w-11 h-11 rounded-full bg-white/90 text-slate-900 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
              </span>
            </button>
          </div>

          {/* Filmstrip + trim slider */}
          <div className="space-y-2">
            <div className="relative h-14 rounded-lg overflow-hidden flex border border-slate-200">
              {filmstrip.map((frame, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={frame} alt="" className="h-full flex-1 object-cover select-none pointer-events-none" draggable={false} />
              ))}
              {/* Dimmed regions outside the selected trim range */}
              <div
                className="absolute inset-y-0 left-0 bg-slate-950/55"
                style={{ width: `${(reel.start / sourceDuration) * 100}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-slate-950/55"
                style={{ width: `${100 - (reel.end / sourceDuration) * 100}%` }}
              />
              {/* Playhead */}
              <div
                className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_4px_rgba(0,0,0,0.6)] pointer-events-none"
                style={{ left: `${playheadPct}%` }}
              />
            </div>

            <Slider.Root
              className="relative flex items-center select-none touch-none h-5"
              min={0}
              max={sourceDuration}
              step={0.1}
              minStepsBetweenThumbs={1}
              value={[reel.start, reel.end]}
              onValueChange={([start, end]) => onChange({ start, end })}
            >
              <Slider.Track className="bg-slate-200 relative grow rounded-full h-1.5">
                <Slider.Range className="absolute bg-red-500 rounded-full h-full" />
              </Slider.Track>
              <Slider.Thumb
                aria-label="Clip start"
                className="block w-4 h-4 bg-white border-2 border-red-500 rounded-full shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 cursor-grab active:cursor-grabbing"
              />
              <Slider.Thumb
                aria-label="Clip end"
                className="block w-4 h-4 bg-white border-2 border-red-500 rounded-full shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 cursor-grab active:cursor-grabbing"
              />
            </Slider.Root>

            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-600">
                {formatTime(reel.start)} – {formatTime(reel.end)}
                <span className="text-slate-400 font-normal"> &middot; {formatTime(clipDuration)} clip</span>
              </span>
              <button
                type="button"
                onClick={() => onChange({ start: reel.suggestedStart, end: reel.suggestedEnd })}
                disabled={isAtAutoCut}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 disabled:text-slate-300 disabled:cursor-default transition-colors cursor-pointer"
              >
                <RotateCcw size={11} /> Reset to auto-cut
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
