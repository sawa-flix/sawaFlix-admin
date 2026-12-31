'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Palette, ListVideo, BellRing, Loader2, AlertTriangle, Trash2, Rocket, Save } from 'lucide-react';
import { PlaylistBrandForm, PlaylistBrandValue, ACCENT_COLORS, PLAYLIST_THEMES } from '@/components/playlists/PlaylistBrandForm';
import { PlaylistLivePreview } from '@/components/playlists/PlaylistLivePreview';
import { PlaylistContentPicker } from '@/components/playlists/PlaylistContentPicker';
import { PlaylistNotifyForm, PlaylistNotifyValue } from '@/components/playlists/PlaylistNotifyForm';
import { getPlaylist, updatePlaylist, publishPlaylist, deletePlaylist, uploadPlaylistCover, PlaylistRecord } from '@/services/playlistService';
import { SawaflixLoader } from '@/components/SawaflixLogo';

type TabKey = 'brand' | 'content' | 'notify';

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
  { key: 'brand', label: 'Brand & Details', icon: Palette },
  { key: 'content', label: 'Videos', icon: ListVideo },
  { key: 'notify', label: 'Notify Users', icon: BellRing },
];

export default function PlaylistDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [playlist, setPlaylist] = useState<PlaylistRecord | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('brand');
  const [saveState, setSaveState] = useState<'idle' | 'pending' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const [brand, setBrand] = useState<PlaylistBrandValue>({
    title: '',
    description: '',
    theme: PLAYLIST_THEMES[0],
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

  const load = () => {
    if (!id) return;
    setLoadStatus('loading');
    getPlaylist(id)
      .then((data) => {
        setPlaylist(data);
        setBrand({
          title: data.title,
          description: data.description || '',
          theme: (PLAYLIST_THEMES as readonly string[]).includes(data.theme) ? (data.theme as any) : PLAYLIST_THEMES[0],
          accentColor: data.accentColor,
          visibility: data.visibility,
          coverFile: null,
          coverUrl: data.coverUrl,
        });
        setContentIds(data.contentIds || []);
        setNotify({
          enabled: data.notify.enabled,
          mode: data.notify.mode,
          scheduledAt: data.notify.scheduledAt ? data.notify.scheduledAt.slice(0, 16) : '',
          title: data.notify.title || '',
          message: data.notify.message || '',
        });
        setLoadStatus('ready');
      })
      .catch((err) => {
        console.error('Failed to load playlist:', err);
        setLoadStatus('error');
      });
  };

  useEffect(load, [id]);

  const updateBrand = (patch: Partial<PlaylistBrandValue>) => setBrand((prev) => ({ ...prev, ...patch }));
  const updateNotify = (patch: Partial<PlaylistNotifyValue>) => setNotify((prev) => ({ ...prev, ...patch }));

  const handleSave = async () => {
    if (!playlist) return;
    setSaveState('pending');
    setSaveError(null);
    // Only re-upload if the admin actually picked a new cover — otherwise keep the existing one.
    let coverKey = playlist.coverKey ?? undefined;
    if (brand.coverFile) {
      try {
        coverKey = await uploadPlaylistCover(brand.coverFile);
      } catch (err) {
        console.error('Failed to upload playlist cover:', err);
        const reason = err instanceof Error ? err.message : String(err);
        setSaveError(
          reason === 'Failed to fetch'
            ? 'Could not reach Cloudflare R2 to upload the cover image (network/CORS error). The backend connection is fine — this specific failure is the direct browser-to-R2 upload. Try again, or re-select the image.'
            : `Cover image upload failed: ${reason}`
        );
        setSaveState('error');
        return;
      }
    }

    try {
      await updatePlaylist(playlist.id, {
        title: brand.title.trim(),
        description: brand.description.trim() || undefined,
        theme: brand.theme,
        accentColor: brand.accentColor,
        visibility: brand.visibility,
        coverKey,
        contentIds,
        notify: {
          enabled: notify.enabled,
          mode: notify.mode,
          scheduledAt: notify.mode === 'scheduled' && notify.scheduledAt ? new Date(notify.scheduledAt).toISOString() : undefined,
          title: notify.title.trim() || undefined,
          message: notify.message.trim() || undefined,
        },
      });
      setSaveState('idle');
      load();
    } catch (err) {
      console.error('Failed to save playlist:', err);
      const reason = err instanceof Error ? err.message : 'Something went wrong saving this playlist.';
      setSaveError(
        reason === 'Failed to fetch'
          ? 'Could not reach the admin backend to save changes — check that sawaflix-admin-backend is running (and Docker, for its Postgres container).'
          : reason
      );
      setSaveState('error');
    }
  };

  const handlePublish = async () => {
    if (!playlist) return;
    setSaveState('pending');
    setSaveError(null);
    try {
      await handleSave();
      await publishPlaylist(playlist.id);
      load();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to publish this playlist.');
      setSaveState('error');
    } finally {
      setSaveState('idle');
    }
  };

  const handleDelete = async () => {
    if (!playlist) return;
    setDeleting(true);
    try {
      await deletePlaylist(playlist.id);
      router.push('/admin/content/playlists');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete this playlist.');
      setDeleting(false);
    }
  };

  if (loadStatus === 'loading') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <SawaflixLoader size={54} text="Loading playlist..." />
      </div>
    );
  }

  if (loadStatus === 'error' || !playlist) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 p-12 text-center max-w-lg mx-auto shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle size={24} />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Couldn&apos;t load this playlist</h2>
        <p className="text-xs text-slate-500 mb-6">It may have been deleted, or the backend is unreachable.</p>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer shadow-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-24">
      <div className="flex items-center justify-between gap-3 flex-wrap">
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
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight font-montserrat">{playlist.title}</h1>
              <span
                className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border ${
                  playlist.status === 'published'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : 'text-slate-600 bg-slate-100 border-slate-200'
                }`}
              >
                {playlist.status === 'published' ? 'Published' : 'Draft'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {playlist.itemCount} {playlist.itemCount === 1 ? 'video' : 'videos'} · add more any time, including videos uploaded on different days.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={deleting}
            className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            title="Delete playlist"
          >
            <Trash2 size={16} />
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saveState === 'pending'}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {saveState === 'pending' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Save Changes
          </button>
          {playlist.status !== 'published' && (
            <button
              type="button"
              onClick={handlePublish}
              disabled={saveState === 'pending'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Rocket size={13} /> Publish
            </button>
          )}
        </div>
      </div>

      {saveState === 'error' && saveError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
          <AlertTriangle size={14} className="shrink-0" /> {saveError}
        </div>
      )}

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

      {confirmingDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
              <AlertTriangle size={24} />
            </div>
            <h3 className="text-base font-bold text-slate-900">Delete &quot;{playlist.title}&quot;?</h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              This removes the playlist and its notification schedule. The videos inside it are not deleted.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
