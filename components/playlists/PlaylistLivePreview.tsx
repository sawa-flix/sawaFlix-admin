'use client';

import React from 'react';
import { Play, ListMusic } from 'lucide-react';

export interface PlaylistBrand {
  title: string;
  description: string;
  coverUrl: string | null;
  theme: string;
  accentColor: string;
  itemCount: number;
}

interface PlaylistLivePreviewProps {
  brand: PlaylistBrand;
}

/**
 * Renders the same two surfaces a real playlist will actually appear on —
 * the library grid card and the featured hero banner — so creating the
 * brand here isn't a guess at what it'll look like later, it's a preview
 * of it.
 */
export function PlaylistLivePreview({ brand }: PlaylistLivePreviewProps) {
  const hasTitle = brand.title.trim().length > 0;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">Library card preview</p>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="relative aspect-video overflow-hidden" style={{ backgroundColor: brand.coverUrl ? undefined : brand.accentColor + '1A' }}>
            {brand.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.coverUrl} alt={brand.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center" style={{ color: brand.accentColor }}>
                <ListMusic size={28} />
              </div>
            )}
            <div className="absolute inset-0 bg-black/10 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
              <div className="w-10 h-10 rounded-full text-white flex items-center justify-center shadow-lg" style={{ backgroundColor: brand.accentColor }}>
                <Play size={16} fill="currentColor" className="ml-0.5" />
              </div>
            </div>
          </div>
          <div className="p-4">
            <h3 className={`text-sm font-bold line-clamp-1 ${hasTitle ? 'text-slate-900' : 'text-slate-300 italic'}`}>
              {hasTitle ? brand.title : 'Untitled playlist'}
            </h3>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
              <span>{brand.itemCount} {brand.itemCount === 1 ? 'video' : 'videos'}</span>
              <span className="font-medium" style={{ color: brand.accentColor }}>{brand.theme}</span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">Featured banner preview</p>
        <div className="relative rounded-2xl overflow-hidden aspect-[21/9]" style={{ backgroundColor: brand.coverUrl ? undefined : brand.accentColor + '1A' }}>
          {brand.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <span
              className="inline-block text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded mb-1.5 text-white"
              style={{ backgroundColor: brand.accentColor }}
            >
              {brand.theme}
            </span>
            <h3 className="text-base font-extrabold text-white font-montserrat line-clamp-1">
              {hasTitle ? brand.title : 'Untitled playlist'}
            </h3>
            {brand.description && (
              <p className="text-[11px] text-white/80 mt-0.5 line-clamp-1">{brand.description}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
