'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getAdminContentById,
  AdminContent,
  deleteAdminContent,
  getVideoInteractivityStats,
  getVideoComments,
  postVideoCommentReply,
  deleteVideoComment,
  AdminVideoComment,
  AdminVideoStats
} from '@/services/adminContentService';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import MediaPlayerModal from '@/components/Common/MediaPlayerModal';
import {
  ArrowLeft,
  Play,
  Copy,
  Check,
  Trash2,
  Eye,
  ThumbsUp,
  MessageSquare,
  Share2,
  Clock,
  Tag,
  User,
  Video as VideoIcon,
  Film,
  Scissors
} from 'lucide-react';

export default function VideoDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [video, setVideo] = useState<AdminContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [playingMedia, setPlayingMedia] = useState<{ url: string; title: string; isAudio: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [commentFilter, setCommentFilter] = useState<'all' | 'top'>('all');
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const [adminStats, setAdminStats] = useState<AdminVideoStats | null>(null);
  const [adminComments, setAdminComments] = useState<AdminVideoComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [replySubmitting, setReplySubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const data = await getAdminContentById(id);
        setVideo(data);
      } catch (e) {
        console.error('Failed to load video details:', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  useEffect(() => {
    async function loadInteractions() {
      if (!id) return;
      setCommentsLoading(true);
      try {
        const [statsData, commentsData] = await Promise.all([
          getVideoInteractivityStats(id),
          getVideoComments(id, commentFilter === 'top' ? 'top' : 'newest'),
        ]);
        if (statsData) setAdminStats(statsData);
        if (commentsData?.comments) setAdminComments(commentsData.comments);
      } catch (err) {
        console.warn('Failed to load video interactions:', err);
      } finally {
        setCommentsLoading(false);
      }
    }
    loadInteractions();
  }, [id, commentFilter]);

  const handleSendReply = async (parentId: string) => {
    if (!replyText.trim() || !id) return;
    setReplySubmitting(true);
    try {
      const res = await postVideoCommentReply(id, replyText.trim(), parentId);
      if (res?.comment) {
        setAdminComments((prev) =>
          prev.map((c) => {
            if (c.id === parentId) {
              const updatedReplies = [...(c.replies || []), res.comment];
              return { ...c, replies: updatedReplies, repliesCount: updatedReplies.length };
            }
            return c;
          })
        );
        if (adminStats) setAdminStats({ ...adminStats, commentsCount: adminStats.commentsCount + 1 });
      }
      setReplyOpenId(null);
      setReplyText('');
    } catch (err: any) {
      alert(err.message || 'Failed to post reply');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleModerateComment = async (commentId: string) => {
    if (!confirm('Are you sure you want to remove this comment from public discussions?')) return;
    try {
      await deleteVideoComment(commentId);
      setAdminComments((prev) => prev.filter((c) => c.id !== commentId));
      if (adminStats) setAdminStats({ ...adminStats, commentsCount: Math.max(0, adminStats.commentsCount - 1) });
    } catch (err: any) {
      alert(err.message || 'Failed to moderate comment');
    }
  };

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    if (!video || !confirm(`Are you sure you want to delete "${video.title}"?`)) return;
    setDeleting(true);
    try {
      await deleteAdminContent(video.id);
      router.push('/admin/content/feed');
    } catch (err: any) {
      alert(err.message || 'Failed to delete video');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <SawaflixLoader size={54} text="Loading content details..." />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 p-12 text-center max-w-lg mx-auto shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-500">
          <VideoIcon size={26} />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Video Not Found</h2>
        <p className="text-xs text-slate-500 mb-6">
          The requested video could not be located in the media database or catalog.
        </p>
        <Link
          href="/admin/content/feed"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer shadow-sm"
        >
          <ArrowLeft size={14} />
          <span>Back to Uploaded Feed</span>
        </Link>
      </div>
    );
  }

  const v = video as any;
  const mediaUrl = v.media_url || v.video_url || video.youtube_url || '';
  const durationSec = v.duration || 0;
  const minutes = Math.floor(durationSec / 60);
  const seconds = Math.floor(durationSec % 60);
  const formattedDuration = durationSec ? `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}` : '—';
  const reels: Array<{ title?: string; startSec: number; endSec: number }> = v.reels || [];
  const statusLabel: Record<string, { text: string; tone: string }> = {
    published: { text: 'Published', tone: 'bg-emerald-50 border-emerald-200/80 text-emerald-700' },
    draft: { text: 'Draft', tone: 'bg-slate-100 border-slate-200 text-slate-600' },
    queued: { text: 'Queued for processing', tone: 'bg-amber-50 border-amber-200 text-amber-700' },
    processing: { text: 'Processing', tone: 'bg-amber-50 border-amber-200 text-amber-700' },
    ready: { text: 'Ready', tone: 'bg-blue-50 border-blue-200 text-blue-700' },
    failed: { text: 'Failed', tone: 'bg-rose-50 border-rose-200 text-rose-700' },
  };
  const status = statusLabel[video.status] || statusLabel.draft;

  const STATS = [
    { label: 'Views', value: adminStats?.viewsCount ?? 0, icon: Eye },
    { label: 'Likes', value: adminStats?.likesCount ?? 0, icon: ThumbsUp },
    { label: 'Comments', value: adminStats?.commentsCount ?? adminComments.length, icon: MessageSquare },
    { label: 'Shares', value: adminStats?.sharesCount ?? 0, icon: Share2 },
  ];

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200 text-left max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/content/feed"
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors shrink-0"
            title="Back to Uploaded Feed"
          >
            <ArrowLeft size={16} />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-medium">
              <Link href="/admin/content/feed" className="hover:text-slate-600 transition-colors">Catalog</Link>
              <span>/</span>
              <span className="text-slate-500 truncate max-w-[280px]">{video.title}</span>
            </div>
            <div className="flex items-center gap-2.5 mt-0.5 flex-wrap">
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight truncate max-w-md">{video.title}</h1>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${status.tone}`}>
                {status.text}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mediaUrl && (
            <button
              onClick={() => setPlayingMedia({ url: mediaUrl, title: video.title, isAudio: false })}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Play size={12} fill="currentColor" />
              <span>Preview</span>
            </button>
          )}
          {mediaUrl && (
            <button
              onClick={() => handleCopy(mediaUrl)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Copy stream endpoint"
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
          )}
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="p-2 rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            title="Delete Video"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Player + key stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-3xl p-4 shadow-xs">
          <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-200/80">
            {mediaUrl ? (
              <video key={mediaUrl} src={mediaUrl} controls playsInline preload="metadata" crossOrigin="anonymous" className="w-full h-full object-contain bg-black" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">No media stream available</div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-3xl p-5 shadow-xs">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Engagement</h3>
          <div className="grid grid-cols-2 gap-3">
            {STATS.map((s) => (
              <div key={s.label} className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                <div className="flex items-center justify-between text-slate-400 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider">{s.label}</span>
                  <s.icon size={13} />
                </div>
                <div className="text-xl font-black text-slate-900">{s.value.toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
        <div>
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Description</h3>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {video.description || 'No description provided for this video.'}
          </p>
        </div>

        <div className="border-t border-slate-100 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Category</span>
            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold">
              {video.category || 'Uncategorized'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Duration</span>
            <span className="font-bold text-slate-800 font-mono flex items-center gap-1.5">
              <Clock size={12} className="text-slate-400" /> {formattedDuration}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Visibility</span>
            <span className="font-bold text-slate-800 capitalize">{v.visibility || 'Public'}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Age Rating</span>
            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
              v.age_restriction ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}>
              {v.age_restriction ? '18+ Restricted' : 'All Ages'}
            </span>
          </div>
        </div>

        {reels.length > 0 && (
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Scissors size={12} /> <span>Reels ({reels.length})</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {reels.map((r, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200/80">
                  <Film size={11} className="text-slate-400" />
                  {r.title || `Reel ${i + 1}`} · {Math.round(r.endSec - r.startSec)}s
                </span>
              ))}
            </div>
          </div>
        )}

        {v.tags && v.tags.length > 0 && (
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Tag size={12} /> <span>Tags</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {v.tags.map((t: string, i: number) => (
                <span key={i} className="px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200/80">#{t}</span>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-slate-100 pt-5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
              {(video.author_name || 'A')[0]}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">{video.author_name || 'Admin Upload'}</div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1"><User size={10} /> Creator</div>
            </div>
          </div>
          <Link href="/admin/creators" className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0">
            View Profile
          </Link>
        </div>
      </div>

      {/* Comments */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquare size={14} className="text-slate-600" />
            <span>Comments ({adminStats?.commentsCount ?? adminComments.length})</span>
          </h3>
          <div className="flex items-center gap-1 text-[11px]">
            <button
              onClick={() => setCommentFilter('all')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${commentFilter === 'all' ? 'bg-slate-900 text-white font-bold' : 'text-slate-500 hover:text-slate-900'}`}
            >
              All
            </button>
            <button
              onClick={() => setCommentFilter('top')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${commentFilter === 'top' ? 'bg-slate-900 text-white font-bold' : 'text-slate-500 hover:text-slate-900'}`}
            >
              Top
            </button>
          </div>
        </div>

        <div className="space-y-3.5 text-xs">
          {commentsLoading ? (
            <div className="p-8 text-center text-slate-400 text-xs">Loading comments...</div>
          ) : adminComments.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-slate-50/50 border border-slate-100 text-slate-400 text-xs">
              No comments yet on this video.
            </div>
          ) : (
            adminComments.map((comment) => (
              <div key={comment.id} className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-[10px] flex items-center justify-center overflow-hidden">
                      {comment.userAvatar ? (
                        <img src={comment.userAvatar} alt={comment.userName} className="w-full h-full object-cover" />
                      ) : (
                        comment.userName?.[0]?.toUpperCase() || 'U'
                      )}
                    </div>
                    <span className="font-bold text-slate-900">{comment.userName}</span>
                    {comment.userRole && !['viewer', 'user', 'member'].includes(comment.userRole.toLowerCase()) && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                        {comment.userRole}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(comment.createdAt).toLocaleDateString()}</span>
                </div>

                <p className="text-slate-700 leading-relaxed font-normal">{comment.content}</p>

                <div className="flex items-center gap-3 text-[10px] text-slate-400 pt-1 font-semibold">
                  <span className="flex items-center gap-1 text-slate-700">
                    <ThumbsUp size={11} /> {comment.likesCount || 0}
                  </span>
                  <button
                    onClick={() => {
                      setReplyOpenId(replyOpenId === comment.id ? null : comment.id);
                      setReplyText('');
                    }}
                    className="hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    {replyOpenId === comment.id ? 'Cancel' : 'Reply'}
                  </button>
                  <button onClick={() => handleModerateComment(comment.id)} className="hover:text-rose-600 transition-colors cursor-pointer">
                    Moderate
                  </button>
                </div>

                {replyOpenId === comment.id && (
                  <div className="pt-2 flex items-center gap-2 animate-in fade-in">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Write a creator reply to @${comment.userName}...`}
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-hidden focus:ring-1 focus:ring-slate-900"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSendReply(comment.id);
                      }}
                    />
                    <button
                      onClick={() => handleSendReply(comment.id)}
                      disabled={replySubmitting || !replyText.trim()}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                    >
                      {replySubmitting ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                )}

                {comment.replies && comment.replies.length > 0 && (
                  <div className="mt-3 pl-3 border-l-2 border-slate-200 space-y-2.5">
                    {comment.replies.map((reply) => (
                      <div key={reply.id} className="pt-1 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-800">{reply.userName}</span>
                            {reply.userRole && !['viewer', 'user'].includes(reply.userRole.toLowerCase()) && (
                              <span className="px-1 py-0.2 rounded text-[8px] font-bold bg-slate-100 text-slate-700">{reply.userRole}</span>
                            )}
                          </div>
                          <button onClick={() => handleModerateComment(reply.id)} className="text-[9px] text-slate-400 hover:text-rose-600 cursor-pointer">
                            Remove
                          </button>
                        </div>
                        <p className="text-slate-600 font-normal">{reply.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {playingMedia && (
        <MediaPlayerModal isOpen={true} onClose={() => setPlayingMedia(null)} url={playingMedia.url} title={playingMedia.title} isAudio={playingMedia.isAudio} />
      )}
    </div>
  );
}
