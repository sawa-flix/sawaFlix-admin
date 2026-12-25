'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus, Play, ListMusic, Bell } from 'lucide-react';

export default function ContentPlaylistsPage() {
  const [playlists] = useState([
    { title: 'Top Hits of Africa 2026', itemsCount: 24, curator: 'SawaFlix Editorial', banner: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&h=200&fit=crop', accentColor: '#E50914' },
    { title: 'African Cinema Spotlights', itemsCount: 12, curator: 'Curator Desk', banner: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400&h=200&fit=crop', accentColor: '#4F46E5' },
    { title: 'Laugh Out Loud Comedy Reels', itemsCount: 30, curator: 'Community Team', banner: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&h=200&fit=crop', accentColor: '#D4A017' },
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Playlists</h1>
          <p className="text-xs text-slate-500 mt-1">Themed collections — a culture, a series, an artist — with their own cover and notifications.</p>
        </div>
        {playlists.length > 0 && (
          <Link
            href="/admin/content/playlists/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0"
          >
            <Plus size={15} /> New Playlist
          </Link>
        )}
      </div>

      {playlists.length === 0 ? (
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

          {playlists.map((pl, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden group hover:border-slate-300 hover:shadow-md transition-all">
              <div className="relative aspect-video bg-slate-900 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pl.banner} alt={pl.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="w-10 h-10 rounded-full text-white flex items-center justify-center shadow-lg" style={{ backgroundColor: pl.accentColor }}>
                    <Play size={16} fill="currentColor" className="ml-0.5" />
                  </div>
                </div>
                <span
                  className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full text-white shadow-sm"
                  style={{ backgroundColor: pl.accentColor }}
                >
                  <Bell size={9} /> Notify on
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{pl.title}</h3>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span>{pl.itemsCount} videos</span>
                  <span className="font-medium text-slate-600">{pl.curator}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
