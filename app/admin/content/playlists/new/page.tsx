'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Palette, ListVideo, BellRing, Loader2, AlertTriangle } from 'lucide-react';
import { PlaylistBrandForm, PlaylistBrandValue, ACCENT_COLORS } from '@/components/playlists/PlaylistBrandForm';
import { PlaylistLivePreview } from '@/components/playlists/PlaylistLivePreview';
import { PlaylistContentPicker } from '@/components/playlists/PlaylistContentPicker';
import { PlaylistNotifyForm, PlaylistNotifyValue } from '@/components/playlists/PlaylistNotifyForm';
import { uploadPlaylistCover, createPlaylist, updatePlaylist, publishPlaylist } from '@/services/playlistService';

type TabKey = 'brand' | 'content' | 'notify';

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
  { key: 'brand', label: 'Brand & Details', icon: Palette },
  { key: 'content', label: 'Add Content', icon: ListVideo },
  { key: 'notify', label: 'Notify Users', icon: BellRing },
];

export default function NewPlaylistPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('brand');
  const [submitState, setSubmitState] = useState<'idle' | 'pending' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);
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
  const [notify, setNotify] = useState<PlaylistNotifyValue>({
    enabled: true,
    mode: 'now',
    scheduledAt: '',
    title: '',
    message: '',
  });

  const updateBrand = (patch: Partial<PlaylistBrandValue>) => setBrand((prev) => ({ ...prev, ...patch }));
  const updateNotify = (patch: Partial<PlaylistNotifyValue>) => setNotify((prev) => ({ ...prev, ...patch }));

  const canCreate = brand.title.trim().length > 0 && Boolean(brand.coverUrl) && contentIds.length > 0 && submitState !== 'pending';

  const handleCreate = async () => {
    if (!brand.coverFile || submitState === 'pending') return;
    setSubmitState('pending');
    setSubmitError(null);
    try {
      const coverKey = await uploadPlaylistCover(brand.coverFile);
      const playlist = await createPlaylist({
        title: brand.title.trim(),
        description: brand.description.trim() || undefined,
        theme: brand.theme,
        accentColor: brand.accentColor,
        visibility: brand.visibility,
        coverKey,
      });
      await updatePlaylist(playlist.id, {
        contentIds,
        notify: {
          enabled: notify.enabled,
          mode: notify.mode,
          scheduledAt: notify.mode === 'scheduled' && notify.scheduledAt ? new Date(notify.scheduledAt).toISOString() : undefined,
          title: notify.title.trim() || undefined,
          message: notify.message.trim() || undefined,
        },
      });
      await publishPlaylist(playlist.id);
      router.push('/admin/content/playlists');
    } catch (err) {
      console.error('Failed to create playlist:', err);
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong creating this playlist.');
      setSubmitState('error');
    }
  };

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
            <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wide text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100">
              Playlist Studio
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Build a themed collection — a culture, a movie series, an artist — with its own look and launch moment.
          </p>
        </div>
      </div>

      {/* Studio layout: sticky live preview + tabbed builder. A materially
          different shape from the upload wizard's centered linear stepper,
          on purpose — this is a workspace, not a pipeline. */}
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

        <div className="space-y-5">
          {/* Tab bar */}
          <div className="flex items-center gap-1.5 bg-white border border-slate-200/90 rounded-2xl p-1.5 shadow-xs">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                  }`}
                >
                  <Icon size={14} />
                  <span className="hidden sm:inline">{tab.label}</span>
                  {tab.key === 'content' && contentIds.length > 0 && (
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>
                      {contentIds.length}
                    </span>
                  )}
                  {tab.key === 'notify' && notify.enabled && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : 'bg-red-500'}`} />
                  )}
                </button>
              );
            })}
          </div>

          {activeTab === 'brand' && <PlaylistBrandForm value={brand} onChange={updateBrand} />}
          {activeTab === 'content' && <PlaylistContentPicker selectedIds={contentIds} onChange={setContentIds} />}
          {activeTab === 'notify' && (
            <PlaylistNotifyForm value={notify} onChange={updateNotify} accentColor={brand.accentColor} playlistTitle={brand.title} />
          )}
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-4 sm:px-8 py-4 z-30">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <p className={`text-[11px] flex items-center gap-1.5 ${submitState === 'error' ? 'text-rose-500' : 'text-slate-400'}`}>
            {submitState === 'error' && <AlertTriangle size={12} />}
            {submitState === 'error'
              ? submitError
              : canCreate
              ? `Ready — ${contentIds.length} ${contentIds.length === 1 ? 'video' : 'videos'} added.`
              : !brand.title.trim() || !brand.coverUrl
              ? 'Add a cover image and a title to continue.'
              : 'Add at least one video in the "Add Content" tab to continue.'}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/admin/content/playlists"
              className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold transition-colors"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={handleCreate}
              disabled={!canCreate}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitState === 'pending' && <Loader2 size={13} className="animate-spin" />}
              {submitState === 'pending' ? 'Creating...' : 'Create Playlist'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
