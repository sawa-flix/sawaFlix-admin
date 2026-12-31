'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Play, ListMusic, Bell, AlertTriangle, RefreshCw } from 'lucide-react';
import { listPlaylists, PlaylistRecord } from '@/services/playlistService';
import { SawaflixLoader } from '@/components/SawaflixLogo';

export default function ContentPlaylistsPage() {
  const [playlists, setPlaylists] = useState<PlaylistRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = () => {
    setStatus('loading');
    listPlaylists()
      .then((data) => {
        setPlaylists(data);
        setStatus('ready');
      })
      .catch((err) => {
        console.error('Failed to load playlists:', err);
        setErrorMessage(err instanceof Error ? err.message : 'Something went wrong reaching the backend.');
        setStatus('error');
      });
  };

  useEffect(load, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Playlists</h1>
          <p className="text-xs text-slate-500 mt-1">Themed collections — a culture, a series, an artist — with their own cover and notifications.</p>
        </div>
        {status === 'ready' && playlists.length > 0 && (
          <Link
            href="/admin/content/playlists/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0"
          >
            <Plus size={15} /> New Playlist
          </Link>
        )}
      </div>

      {status === 'loading' ? (
        <div className="flex justify-center py-20">
          <SawaflixLoader size={48} text="Loading playlists..." />
        </div>
      ) : status === 'error' ? (
        <div className="flex flex-col items-center justify-center text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mb-4">
            <AlertTriangle size={24} />
          </div>
          <h2 className="text-base font-bold text-slate-900">Couldn&apos;t load playlists</h2>
          <p className="text-xs text-slate-500 mt-1.5 max-w-sm">{errorMessage || 'Something went wrong reaching the backend. Try again.'}</p>
          <button
            type="button"
            onClick={load}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : playlists.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mb-4">
            <ListMusic size={26} />
          </div>
          <h2 className="text-base font-bold text-slate-900">No playlists yet</h2>
          <p className="text-xs text-slate-500 mt-1.5 max-w-sm">
            Group related videos — a culture, a movie series, an artist — into a themed collection with its own cover and brand.
          </p>
          <Link
            href="/admin/content/playlists/new"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Plus size={15} /> Start your first playlist
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Always-visible "create new" tile — the most discoverable way in,
              right alongside the playlists people already made. */}
          <Link
            href="/admin/content/playlists/new"
            className="group flex flex-col items-center justify-center gap-2.5 aspect-video rounded-2xl border-2 border-dashed border-slate-200 hover:border-red-300 hover:bg-red-50/30 transition-all cursor-pointer"
          >
            <div className="w-11 h-11 rounded-2xl bg-slate-100 group-hover:bg-red-100 text-slate-400 group-hover:text-red-500 flex items-center justify-center transition-colors">
              <Plus size={20} />
            </div>
            <span className="text-xs font-bold text-slate-500 group-hover:text-red-600 transition-colors">New Playlist</span>
          </Link>

          {playlists.map((pl) => (
            <Link
              key={pl.id}
              href={`/admin/content/playlists/${pl.id}`}
              className="block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden group hover:border-slate-300 hover:shadow-md transition-all cursor-pointer"
            >
              <div className="relative aspect-video bg-slate-900 overflow-hidden">
                {pl.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pl.coverUrl} alt={pl.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600">
                    <ListMusic size={28} />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="w-10 h-10 rounded-full text-white flex items-center justify-center shadow-lg" style={{ backgroundColor: pl.accentColor }}>
                    <Play size={16} fill="currentColor" className="ml-0.5" />
                  </div>
                </div>
                <span
                  className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full text-white shadow-sm"
                  style={{ backgroundColor: pl.notify.enabled ? pl.accentColor : '#64748b' }}
                >
                  <Bell size={9} /> {pl.notify.enabled ? (pl.notify.dispatched ? 'Notified' : 'Notify on') : 'Notify off'}
                </span>
                <span
                  className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full shadow-sm ${
                    pl.status === 'published' ? 'bg-emerald-500 text-white' : 'bg-white/90 text-slate-700'
                  }`}
                >
                  {pl.status === 'published' ? 'Published' : 'Draft'}
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{pl.title}</h3>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span>{pl.itemCount} {pl.itemCount === 1 ? 'video' : 'videos'}</span>
                  <span className="font-medium text-slate-600 capitalize">{pl.theme}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
