'use client';

import React, { useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { Users, Film, CheckCircle2, AlertCircle, Loader2, Building2 } from 'lucide-react';

const LIVEURL = process.env.NEXT_PUBLIC_ADMIN_BACKEND_URL || 'https://adminapi.sawaflix.com';
const supabase = createClient();

export default function OrganizationStudio() {
  const [organizationId, setOrganizationId] = useState('');
  const [activeTab, setActiveTab] = useState<'members' | 'publish'>('members');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Team membership state (Part 3)
  const [userId, setUserId] = useState('');
  const [memberRole, setMemberRole] = useState<'manager' | 'editor' | 'viewer'>('editor');
  const [memberStatus, setMemberStatus] = useState<'active' | 'inactive'>('active');

  // Publish content state (Part 4)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Film Studio');
  const [contentType, setContentType] = useState<'video' | 'audio'>('video');
  const [format, setFormat] = useState<'short' | 'standard' | 'long'>('standard');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaPath, setMediaPath] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [duration, setDuration] = useState('120');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [tags, setTags] = useState('');

  const getAccessToken = async (): Promise<string | null> => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  };

  const handleMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!organizationId.trim() || !userId.trim()) {
      setFeedback({ type: 'error', message: 'Organization UUID and User UUID are required.' });
      return;
    }

    setLoading(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Session missing or invalid. Please sign in.');

      const res = await fetch(`${LIVEURL}/api/organizations/${organizationId.trim()}/members`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: userId.trim(),
          member_role: memberRole,
          status: memberStatus,
        }),
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(result.error || result.message || `Request failed (${res.status})`);
      }

      setFeedback({
        type: 'success',
        message: `Member ${result.data?.user_id ?? userId} updated as ${result.data?.member_role ?? memberRole} (${result.data?.status ?? memberStatus}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update team member.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!organizationId.trim() || !title.trim() || !mediaUrl.trim() || !mediaPath.trim()) {
      setFeedback({ type: 'error', message: 'Organization UUID, title, media_url, and media_path are required.' });
      return;
    }

    setLoading(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Session missing or invalid. Please sign in.');

      const payload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        content_type: contentType,
        format,
        media_url: mediaUrl.trim(),
        media_path: mediaPath.trim(),
        duration: Math.max(0, Number(duration) || 0),
        visibility,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      };
      if (coverUrl.trim()) payload.cover_url = coverUrl.trim();

      const res = await fetch(`${LIVEURL}/api/organizations/${organizationId.trim()}/content`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(result.error || result.message || `Request failed (${res.status})`);
      }

      setFeedback({
        type: 'success',
        message: `Published "${title}" to organization catalog.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to publish organization content.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Organization Studio</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage approved organization team members and publish content to the catalog.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
          Organization UUID
        </label>
        <div className="flex items-center gap-2">
          <Building2 size={18} className="text-slate-400" />
          <input
            type="text"
            value={organizationId}
            onChange={(e) => setOrganizationId(e.target.value)}
            placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => { setActiveTab('members'); setFeedback(null); }}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'members'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users size={16} />
          Team Membership
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab('publish'); setFeedback(null); }}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'publish'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Film size={16} />
          Publish Content
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-lg text-sm border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={18} className="shrink-0 mt-0.5" /> : <AlertCircle size={18} className="shrink-0 mt-0.5" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {activeTab === 'members' ? (
        <form onSubmit={handleMemberSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Target User UUID</label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="Existing user UUID"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Member Role</label>
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as 'manager' | 'editor' | 'viewer')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="manager">Manager</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={memberStatus}
                onChange={(e) => setMemberStatus(e.target.value as 'active' | 'inactive')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Save Member
          </button>
        </form>
      ) : (
        <form onSubmit={handlePublishSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Content Type</label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as 'video' | 'audio')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="video">Video</option>
                <option value="audio">Audio</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as 'short' | 'standard' | 'long')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="short">Short</option>
                <option value="standard">Standard</option>
                <option value="long">Long</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Media URL (HTTPS)</label>
              <input
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://media.example.com/short-film.mp4"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Media Path</label>
              <input
                type="text"
                value={mediaPath}
                onChange={(e) => setMediaPath(e.target.value)}
                placeholder="films/short-film.mp4"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Duration (sec)</label>
              <input
                type="number"
                min={0}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Cover URL (optional)</label>
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tags (comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="film, drama"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Publish to Catalog
          </button>
        </form>
      )}
    </div>
  );
}
