'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Search, Plus, ChevronUp, ChevronDown, X, Film, Upload, ArrowUpRight } from 'lucide-react';

export interface PickableContent {
  id: string;
  title: string;
  category: string;
  duration: string;
  thumbnailColor: string;
}

// TODO(backend): stand-in for GET /api/admin/content?status=published — the
// Playlist builder should let an admin pull from everything already
// uploaded, not just what they make in this session.
const MOCK_CONTENT: PickableContent[] = [
  { id: 'c1', title: 'Ancestral Masks of the Grassfields — Ep. 1', category: 'Culture', duration: '14:02', thumbnailColor: '#C2572B' },
  { id: 'c2', title: 'Ancestral Masks of the Grassfields — Ep. 2', category: 'Culture', duration: '13:40', thumbnailColor: '#C2572B' },
  { id: 'c3', title: 'Royal Drums of Bamum — Ep. 1', category: 'Culture', duration: '16:21', thumbnailColor: '#D4A017' },
  { id: 'c4', title: 'Mbororo Seasonal Migration (Documentary)', category: 'Documentary', duration: '22:10', thumbnailColor: '#10B981' },
  { id: 'c5', title: 'Highlanders of Oku — Ep. 1', category: 'Culture', duration: '15:55', thumbnailColor: '#4F46E5' },
  { id: 'c6', title: 'Voices of the Sahel: A Music Journey', category: 'Music', duration: '18:33', thumbnailColor: '#E50914' },
];

interface PlaylistContentPickerProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export function PlaylistContentPicker({ selectedIds, onChange }: PlaylistContentPickerProps) {
  const [search, setSearch] = useState('');

  const selectedItems = selectedIds
    .map((id) => MOCK_CONTENT.find((c) => c.id === id))
    .filter((c): c is PickableContent => Boolean(c));

  const availableItems = MOCK_CONTENT.filter(
    (c) => !selectedIds.includes(c.id) && c.title.toLowerCase().includes(search.toLowerCase())
  );

  const add = (id: string) => onChange([...selectedIds, id]);
  const remove = (id: string) => onChange(selectedIds.filter((x) => x !== id));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...selectedIds];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Add Content</h2>
          <p className="text-xs text-slate-500 mt-1">
            Pick from what&apos;s already uploaded, or add a brand-new video through the usual upload pipeline.
          </p>
        </div>
        <Link
          href="/admin/content/upload"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors shrink-0"
        >
          <Upload size={13} /> Upload new video <ArrowUpRight size={12} />
        </Link>
      </div>

      {/* Selected / ordered list */}
      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">
          In this playlist ({selectedItems.length})
        </p>
        {selectedItems.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl">
            <p className="text-xs text-slate-400">No videos added yet — pick some below.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {selectedItems.map((item, i) => (
              <li key={item.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-xs font-bold text-slate-400 w-5 text-center shrink-0">{i + 1}</span>
                <div className="w-12 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: item.thumbnailColor + '22' }}>
                  <Film size={13} style={{ color: item.thumbnailColor }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-400">{item.category} &middot; {item.duration}</p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                    <ChevronUp size={14} />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === selectedItems.length - 1} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                    <ChevronDown size={14} />
                  </button>
                  <button type="button" onClick={() => remove(item.id)} className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                    <X size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Search + available */}
      <div>
        <div className="relative mb-3">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search uploaded content..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-slate-400 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-900 focus:outline-none transition-all placeholder:text-slate-400"
          />
        </div>
        <ul className="space-y-1.5 max-h-72 overflow-y-auto">
          {availableItems.length === 0 ? (
            <li className="text-xs text-slate-400 italic text-center py-4">
              {search ? 'No matches.' : 'Everything is already in this playlist.'}
            </li>
          ) : (
            availableItems.map((item) => (
              <li key={item.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors">
                <div className="w-12 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: item.thumbnailColor + '22' }}>
                  <Film size={13} style={{ color: item.thumbnailColor }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-400">{item.category} &middot; {item.duration}</p>
                </div>
                <button
                  type="button"
                  onClick={() => add(item.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-red-300 hover:bg-red-50 hover:text-red-600 text-slate-600 text-[11px] font-semibold transition-colors shrink-0 cursor-pointer"
                >
                  <Plus size={12} /> Add
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
