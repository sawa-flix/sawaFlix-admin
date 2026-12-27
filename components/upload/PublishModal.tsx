'use client';

import React, { useState } from 'react';
import { AdminContent } from '@/services/adminContentService';
import { getYouTubeThumbnailUrl } from '@/utils/mediaUtils';
import { X, Film, Music, Tv, Eye, Tag, UserCheck, BellRing, Users, ShieldCheck } from 'lucide-react';

interface PublishModalProps {
  item: Partial<AdminContent> & { id?: string };
  isOpen: boolean;
  isPublishing: boolean;
  onClose: () => void;
  onConfirmPublish: (customizedData: Partial<AdminContent>) => Promise<void>;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  item,
  isOpen,
  isPublishing,
  onClose,
  onConfirmPublish
}) => {
  const [title, setTitle] = useState(item.title || '');
  const [description, setDescription] = useState((item as any).description || '');
  const [category, setCategory] = useState(item.category || 'Video');
  const [format, setFormat] = useState((item as any).format || 'standard');
  const [contentType, setContentType] = useState((item as any).content_type || 'video');
  const [visibility, setVisibility] = useState((item as any).visibility || 'public');
  const [creatorId, setCreatorId] = useState(item.artist_id || (item as any).creator_id || '');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirmPublish({
      ...item,
      title,
      description,
      category,
      format,
      content_type: contentType,
      visibility,
      artist_id: creatorId,
      creator_id: creatorId
    } as any);
  };

  const mediaUrl = (item as any).media_url || (item as any).video_url || item.youtube_url || '';
  const willNotify = visibility === 'public';
  const categoryLabel = category === 'Reel' ? 'Reel' : category;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-2xl my-8">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-montserrat">Publish &amp; Notify</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review how this will appear before it goes live.
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isPublishing}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">

          {/* Media Preview Card */}
          <div className="flex gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/70 items-center">
            <div className="relative w-24 aspect-video rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
              {(() => {
                const effectiveThumb = item.thumbnail_url && !item.thumbnail_url.includes('unsplash.com')
                  ? item.thumbnail_url
                  : getYouTubeThumbnailUrl(mediaUrl);

                if (effectiveThumb) {
                  return <img src={effectiveThumb} alt={title} className="w-full h-full object-cover" />;
                }

                if (mediaUrl) {
                  return (
                    <video
                      src={`${mediaUrl}#t=0.5`}
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  );
                }

                return (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Film size={20} />
                  </div>
                );
              })()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 truncate">{title || 'Untitled Upload'}</p>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500">
                <span className="font-semibold text-red-600">{categoryLabel || 'Video'}</span>
                <span className="text-slate-300">&middot;</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                  <ShieldCheck size={11} /> Ready to publish
                </span>
              </div>
            </div>
          </div>

          {/* Title Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <span>Title</span>
              <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter title as it appears on the main feed"
              className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 focus:ring-2 focus:ring-red-500/10 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
            />
          </div>

          {/* Description Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary or caption for feed viewers..."
              className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 focus:ring-2 focus:ring-red-500/10 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors resize-none"
            />
          </div>

          {/* Grid Selectors: Category & Content Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Tag size={13} className="text-slate-400" />
                <span>Category</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 rounded-xl px-3 py-2.5 text-xs text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="Video">Video</option>
                <option value="Music">Music</option>
                <option value="Culture">Culture</option>
                <option value="Sport">Sport</option>
                <option value="Comedy">Comedy</option>
                <option value="News">News</option>
                <option value="Geography/Nature">Geography/Nature</option>
                <option value="Documentary">Documentary</option>
                <option value="Reel">Reel / Short</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                {contentType === 'audio' ? <Music size={13} className="text-slate-400" /> : <Film size={13} className="text-slate-400" />}
                <span>Content Type</span>
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 rounded-xl px-3 py-2.5 text-xs text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="video">Video Media</option>
                <option value="audio">Audio Track</option>
              </select>
            </div>
          </div>

          {/* Grid Selectors: Format & Visibility */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Tv size={13} className="text-slate-400" />
                <span>Display Format</span>
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 rounded-xl px-3 py-2.5 text-xs text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="standard">Standard (Horizontal 16:9)</option>
                <option value="reel">Reel / Vertical (TikTok 9:16)</option>
                <option value="short">Short Clip (&lt; 60s)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Eye size={13} className="text-slate-400" />
                <span>Visibility</span>
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 rounded-xl px-3 py-2.5 text-xs text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="public">Public (Visible to all users)</option>
                <option value="unlisted">Unlisted (Link only)</option>
                <option value="private">Private (Creator only)</option>
              </select>
            </div>
          </div>

          {/* Creator / Artist ID Optional Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <UserCheck size={13} className="text-slate-400" />
              <span>Creator / Artist ID</span>
            </label>
            <input
              type="text"
              value={creatorId}
              onChange={(e) => setCreatorId(e.target.value)}
              placeholder="Auto-assigned from session if left blank"
              className="w-full bg-slate-50 border border-slate-200 focus:border-red-400 focus:ring-2 focus:ring-red-500/10 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors font-mono"
            />
          </div>

          <div className="border-t border-slate-100" />

          {/* Notify section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BellRing size={15} className={willNotify ? 'text-red-500' : 'text-slate-300'} />
              <p className="text-xs font-bold text-slate-900">
                {willNotify ? 'All users will be notified automatically' : 'Notifications are off for this visibility'}
              </p>
            </div>

            {willNotify && (
              <>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                  Preview — exactly what users will see
                </p>
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <div className="w-8 h-8 rounded-full bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                    <BellRing size={15} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-bold text-slate-900 leading-snug">
                      New {categoryLabel || 'Video'}: {title || 'Untitled Upload'}
                    </p>
                    <p className="text-[10.5px] text-slate-500 mt-0.5">Watch the latest upload on Sawaflix!</p>
                    <p className="text-[9.5px] text-slate-400 mt-1">now</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500">
                  <Users size={12} className="text-slate-400" />
                  <span>This will notify every user with notifications enabled.</span>
                </div>
              </>
            )}

            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-blue-50 text-[10px] text-slate-700">
              <ShieldCheck size={13} className="text-blue-500 shrink-0" />
              <span>You can unpublish this anytime from Content Library — the notification itself can&apos;t be recalled.</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isPublishing}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPublishing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              {isPublishing ? (
                <span>Publishing...</span>
              ) : (
                <>
                  <BellRing size={13} />
                  <span>{willNotify ? 'Publish & Notify Now' : 'Publish'}</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
