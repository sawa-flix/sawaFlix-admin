import { createClient } from '@/utils/supabase/client';

const ADMIN_API_URL = process.env.NEXT_PUBLIC_ADMIN_BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
const supabase = createClient();

const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    Authorization: `Bearer ${session?.access_token || ''}`,
    'Content-Type': 'application/json',
  };
};

export interface PlaylistNotifyPayload {
  enabled: boolean;
  mode: 'now' | 'scheduled';
  scheduledAt?: string;
  title?: string;
  message?: string;
}

export interface PlaylistRecord {
  id: string;
  title: string;
  description?: string | null;
  theme: string;
  accentColor: string;
  visibility: 'public' | 'unlisted' | 'private';
  coverKey?: string | null;
  coverUrl: string | null;
  status: 'draft' | 'published';
  contentIds: string[];
  itemCount: number;
  notify: PlaylistNotifyPayload & { dispatched: boolean; dispatchedAt?: string | null };
  createdAt: string;
  updatedAt: string;
}

async function parseOrThrow(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || `Request failed (${res.status})`);
  }
  return body;
}

export async function presignPlaylistCover(file: File): Promise<{ presignedUrl: string; coverKey: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists/cover-presign`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ filename: file.name, contentType: file.type || 'image/jpeg' }),
  });
  const { data } = await parseOrThrow(res);
  return data;
}

export async function uploadPlaylistCover(file: File): Promise<string> {
  const { presignedUrl, coverKey } = await presignPlaylistCover(file);
  const putRes = await fetch(presignedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'image/jpeg' },
    body: file,
  });
  if (!putRes.ok) throw new Error(`Cover upload to storage failed (${putRes.status})`);
  return coverKey;
}

export async function createPlaylist(data: {
  title: string;
  description?: string;
  theme: string;
  accentColor: string;
  visibility: 'public' | 'unlisted' | 'private';
  coverKey: string;
}): Promise<PlaylistRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  const { data: playlist } = await parseOrThrow(res);
  return playlist;
}

export async function updatePlaylist(
  id: string,
  patch: Partial<{
    title: string;
    description?: string;
    theme: string;
    accentColor: string;
    visibility: 'public' | 'unlisted' | 'private';
    coverKey?: string;
    contentIds: string[];
    notify: Partial<PlaylistNotifyPayload>;
  }>
): Promise<PlaylistRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
  const { data: playlist } = await parseOrThrow(res);
  return playlist;
}

export async function publishPlaylist(id: string): Promise<{ data: PlaylistRecord; notify: unknown }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists/${id}/publish`, {
    method: 'POST',
    headers,
  });
  return parseOrThrow(res);
}

export async function listPlaylists(): Promise<PlaylistRecord[]> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists`, { headers });
  const { data } = await parseOrThrow(res);
  return data;
}

export async function getPlaylist(id: string): Promise<PlaylistRecord> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists/${id}`, { headers });
  const { data } = await parseOrThrow(res);
  return data;
}

export async function deletePlaylist(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/playlists/${id}`, {
    method: 'DELETE',
    headers,
  });
  await parseOrThrow(res);
}
