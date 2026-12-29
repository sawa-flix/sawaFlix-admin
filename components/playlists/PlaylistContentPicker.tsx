'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Plus, ChevronUp, ChevronDown, X, Film, Play, Upload, ArrowUpRight, AlertTriangle, RefreshCw } from 'lucide-react';
import { getAdminContent, AdminContent } from '@/services/adminContentService';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import MediaPlayerModal from '@/components/Common/MediaPlayerModal';

const PALETTE = ['#C2572B', '#D4A017', '#10B981', '#4F46E5', '#E50914'];
const colorFor = (id: string) => PALETTE[Math.abs([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)) % PALETTE.length];

function Thumb({ item, onPreview }: { item: AdminContent; onPreview: (item: AdminContent) => void }) {
  const hasMedia = Boolean((item as any).media_url || (item as any).video_url || item.youtube_url);
  return (
    <button
      type="button"
      onClick={() => hasMedia && onPreview(item)}
      disabled={!hasMedia}
      title={hasMedia ? 'Preview video' : 'No media to preview'}
      className="relative w-16 h-10 rounded-lg overflow-hidden shrink-0 group/thumb disabled:cursor-not-allowed"
      style={{ backgroundColor: !item.thumbnail_url ? colorFor(item.id) + '22' : undefined }}
    >
      {item.thumbnail_url ? (
        <img src={item.thumbnail_url} alt={item.title} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <Film size={13} style={{ color: colorFor(item.id) }} />
        </div>
      )}
      {hasMedia && (
        <div className="absolute inset-0 bg-black/0 group-hover/thumb:bg-black/40 transition-colors flex items-center justify-center">
          <Play size={14} className="text-white opacity-0 group-hover/thumb:opacity-100 transition-opacity" fill="currentColor" />
        </div>
      )}
    </button>
  );
}

interface PlaylistContentPickerProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export function PlaylistContentPicker({ selectedIds, onChange }: PlaylistContentPickerProps) {
  const [search, setSearch] = useState('');
  const [content, setContent] = useState<AdminContent[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [previewItem, setPreviewItem] = useState<AdminContent | null>(null);

  const loadContent = async () => {
    setStatus('loading');
    try {
      const items = await getAdminContent();
      setContent(items);
      setStatus('ready');
    } catch (err) {
      console.error('Failed to load content for playlist picker:', err);
      setStatus('error');
    }
  };

  useEffect(() => {
    loadContent();
  }, []);

  const byId = new Map(content.map((c) => [c.id, c]));
  const selectedItems = selectedIds.map((id) => byId.get(id)).filter((c): c is AdminContent => Boolean(c));
  const availableItems = content.filter(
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
                <Thumb item={item} onPreview={setPreviewItem} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-400">{item.category}</p>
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
            disabled={status !== 'ready'}
            className="w-full bg-slate-50 border border-slate-200 focus:border-slate-400 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-900 focus:outline-none transition-all placeholder:text-slate-400 disabled:opacity-60"
          />
        </div>

        {status === 'loading' && (
          <div className="py-8 flex justify-center">
            <SawaflixLoader size={32} text="Loading uploaded content..." />
          </div>
        )}

        {status === 'error' && (
          <div className="py-8 text-center">
            <AlertTriangle className="mx-auto text-rose-400 mb-2" size={22} />
            <p className="text-xs text-slate-500 mb-3">Couldn&apos;t load your uploaded content.</p>
            <button
              type="button"
              onClick={loadContent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        )}

        {status === 'ready' && (
          <ul className="space-y-1.5 max-h-72 overflow-y-auto">
            {availableItems.length === 0 ? (
              <li className="text-xs text-slate-400 italic text-center py-4">
                {search ? 'No matches.' : content.length === 0 ? 'No uploaded content yet — upload a video first.' : 'Everything is already in this playlist.'}
              </li>
            ) : (
              availableItems.map((item) => (
                <li key={item.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors">
                  <Thumb item={item} onPreview={setPreviewItem} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-[10px] text-slate-400">{item.category}</p>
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
        )}
      </div>

      {previewItem && (
        <MediaPlayerModal
          isOpen={true}
          onClose={() => setPreviewItem(null)}
          url={(previewItem as any).media_url || (previewItem as any).video_url || previewItem.youtube_url || ''}
          title={previewItem.title}
          thumbnail={previewItem.thumbnail_url}
        />
      )}
    </div>
  );
}
