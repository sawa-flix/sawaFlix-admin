'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { PlaylistBrandForm, PlaylistBrandValue, ACCENT_COLORS } from '@/components/playlists/PlaylistBrandForm';
import { PlaylistLivePreview } from '@/components/playlists/PlaylistLivePreview';
import { PlaylistContentPicker } from '@/components/playlists/PlaylistContentPicker';

export default function NewPlaylistPage() {
  const [brand, setBrand] = useState<PlaylistBrandValue>({
    title: '',
    description: '',
    theme: 'Culture',
    accentColor: ACCENT_COLORS[0].value,
    visibility: 'public',
    coverFile: null,
    coverUrl: null,
  });
  const [contentIds, setContentIds] = useState<string[]>([]);

  const updateBrand = (patch: Partial<PlaylistBrandValue>) => setBrand((prev) => ({ ...prev, ...patch }));

  const canCreate = brand.title.trim().length > 0 && Boolean(brand.coverUrl);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {/* Header — deliberately distinct from the upload wizard's header: no
          step counter here, this is a single creative workspace, not a
          linear pipeline. */}
      <div className="flex items-center gap-3">
        <Link
          href="/admin/content/playlists"
          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          aria-label="Back to Playlists"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight font-montserrat">New Playlist</h1>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100">
              <Sparkles size={10} /> Playlist Studio
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Build a themed collection — a culture, a movie series, an artist — with its own look.
          </p>
        </div>
      </div>

      {/* Studio layout: sticky live preview + scrolling builder. A
          materially different shape from the upload wizard's centered
          linear stepper, on purpose — this is a workspace, not a pipeline. */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        <div className="lg:sticky lg:top-24 bg-slate-50/60 border border-slate-200/70 rounded-3xl p-5">
          <PlaylistLivePreview
            brand={{
              title: brand.title,
              description: brand.description,
              coverUrl: brand.coverUrl,
              theme: brand.theme,
              accentColor: brand.accentColor,
              itemCount: contentIds.length,
            }}
          />
        </div>

        <div className="space-y-6">
          <PlaylistBrandForm value={brand} onChange={updateBrand} />
          <PlaylistContentPicker selectedIds={contentIds} onChange={setContentIds} />
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-4 sm:px-8 py-4 z-30">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <p className="text-[11px] text-slate-400">
            {canCreate ? `Ready — ${contentIds.length} ${contentIds.length === 1 ? 'video' : 'videos'} added.` : 'Add a cover image and a title to continue.'}
          </p>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/content/playlists"
              className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold transition-colors"
            >
              Cancel
            </Link>
            <button
              type="button"
              disabled={!canCreate}
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Create Playlist
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
