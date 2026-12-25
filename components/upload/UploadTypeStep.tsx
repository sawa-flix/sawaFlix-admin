'use client';

import React from 'react';
import { Film, Clapperboard, ListMusic } from 'lucide-react';

export type UploadType = 'movie' | 'episode' | 'playlist';

interface UploadTypeStepProps {
  value: UploadType | null;
  onNext: (type: UploadType) => void;
}

interface TypeOption {
  type: UploadType;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
  disabled?: boolean;
}

const OPTIONS: TypeOption[] = [
  {
    type: 'movie',
    icon: Film,
    title: 'Movie or standalone video',
    description: 'A single documentary, short film, music video, or clip — not part of a series.',
  },
  {
    type: 'episode',
    icon: Clapperboard,
    title: 'Episode of a series',
    description: 'Part of a multi-episode series, like "Ancestral Masks of the Grassfields — Ep. 3". We’ll ask which series, season, and episode number next.',
  },
  {
    type: 'playlist',
    icon: ListMusic,
    title: 'Playlist',
    description: 'A curated collection of existing content. Coming soon — not available yet.',
    disabled: true,
  },
];

export function UploadTypeStep({ value, onNext }: UploadTypeStepProps) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-bold text-slate-900">What are you uploading?</h3>
        <p className="text-xs text-slate-500 mt-1">This decides what we ask you for next.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isSelected = value === opt.type;
          return (
            <button
              key={opt.type}
              type="button"
              disabled={opt.disabled}
              onClick={() => onNext(opt.type)}
              className={`text-left p-4 rounded-2xl border transition-all ${
                opt.disabled
                  ? 'bg-slate-50 border-slate-200/70 opacity-60 cursor-not-allowed'
                  : isSelected
                  ? 'bg-red-50/70 border-red-200 ring-2 ring-red-500/20 cursor-pointer'
                  : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 cursor-pointer'
              }`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${
                opt.disabled ? 'bg-slate-200 text-slate-400' : isSelected ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-500'
              }`}>
                <Icon size={17} />
              </div>
              <p className="text-xs font-bold text-slate-900">{opt.title}</p>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.description}</p>
              {opt.disabled && (
                <span className="inline-block mt-2 text-[9px] font-bold uppercase tracking-wide text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                  Coming soon
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
