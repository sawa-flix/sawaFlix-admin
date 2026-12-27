'use client';

import React, { useRef } from 'react';
import { Upload, ImageIcon, X } from 'lucide-react';

export const PLAYLIST_THEMES = ['Culture', 'Movie Series', 'Music', 'Documentary', 'Comedy', 'Sport', 'News'] as const;
export type PlaylistTheme = (typeof PLAYLIST_THEMES)[number];

export const ACCENT_COLORS = [
  { name: 'SawaFlix Red', value: '#E50914' },
  { name: 'Gold', value: '#D4A017' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Terracotta', value: '#C2572B' },
  { name: 'Indigo', value: '#4F46E5' },
] as const;

export interface PlaylistBrandValue {
  title: string;
  description: string;
  theme: PlaylistTheme;
  accentColor: string;
  visibility: 'public' | 'unlisted' | 'private';
  coverFile: File | null;
  coverUrl: string | null;
}

interface PlaylistBrandFormProps {
  value: PlaylistBrandValue;
  onChange: (patch: Partial<PlaylistBrandValue>) => void;
}

export function PlaylistBrandForm({ value, onChange }: PlaylistBrandFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File | null) => {
    if (value.coverUrl) URL.revokeObjectURL(value.coverUrl);
    if (!file) {
      onChange({ coverFile: null, coverUrl: null });
      return;
    }
    onChange({ coverFile: file, coverUrl: URL.createObjectURL(file) });
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Brand &amp; Details</h2>
        <p className="text-xs text-slate-500 mt-1">
          This is what makes the playlist feel like its own thing — a cover, a name, and a theme users recognize.
        </p>
      </div>

      {/* Cover upload */}
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-1.5">Cover Image *</label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] || null)}
        />
        {value.coverUrl ? (
          <div className="relative w-full aspect-[21/9] rounded-xl overflow-hidden border border-slate-200 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value.coverUrl} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => handleFile(null)}
              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
              aria-label="Remove cover image"
            >
              <X size={14} />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-white text-xs font-semibold cursor-pointer"
            >
              Change cover
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0] || null);
            }}
            className="w-full aspect-[21/9] rounded-xl border-2 border-dashed border-slate-200 hover:border-red-300 hover:bg-red-50/30 flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-red-500 transition-all cursor-pointer"
          >
            <Upload size={22} />
            <span className="text-xs font-semibold">Click or drag an image here</span>
            <span className="text-[10px] text-slate-400">Recommended: wide banner, at least 1280&times;550</span>
          </button>
        )}
      </div>

      {/* Title */}
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-1.5">Playlist Title *</label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="e.g. Voices of the Grassfields"
          maxLength={100}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none transition-all"
        />
      </div>

      {/* Description */}
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-1.5">Description</label>
        <textarea
          rows={2}
          value={value.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="What ties these videos together?"
          maxLength={280}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none transition-all resize-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Theme */}
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">Theme</label>
          <select
            value={value.theme}
            onChange={(e) => onChange({ theme: e.target.value as PlaylistTheme })}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 bg-white text-slate-700 text-sm focus:outline-none cursor-pointer"
          >
            {PLAYLIST_THEMES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* Visibility */}
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">Visibility</label>
          <select
            value={value.visibility}
            onChange={(e) => onChange({ visibility: e.target.value as PlaylistBrandValue['visibility'] })}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:border-slate-400 bg-white text-slate-700 text-sm focus:outline-none cursor-pointer"
          >
            <option value="public">Public (Visible to all users)</option>
            <option value="unlisted">Unlisted (Link only)</option>
            <option value="private">Private (Creator only)</option>
          </select>
        </div>
      </div>

      {/* Accent color */}
      <div>
        <label className="text-xs font-semibold text-slate-700 block mb-2 flex items-center gap-1.5">
          <ImageIcon size={13} className="text-slate-400" /> Accent Color
        </label>
        <div className="flex items-center gap-2.5">
          {ACCENT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              onClick={() => onChange({ accentColor: c.value })}
              className={`w-8 h-8 rounded-full transition-all cursor-pointer ${
                value.accentColor === c.value ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : 'hover:scale-105'
              }`}
              style={{ backgroundColor: c.value }}
              aria-label={c.name}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
