import { createClient } from '@/utils/supabase/client';

const ADMIN_API_URL = process.env.NEXT_PUBLIC_ADMIN_BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'https://sawaflix-backend.onrender.com';
const supabase = createClient();

const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    Authorization: `Bearer ${session?.access_token || ''}`,
    'Content-Type': 'application/json',
  };
};

export interface MultipartInitResult {
  videoId: string;
  objectKey: string;
  uploadId: string;
  chunkSize: number;
  totalParts: number;
}

export async function initMultipartUpload(filename: string, contentType: string, fileSize: number): Promise<MultipartInitResult> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/upload/multipart/init`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ filename, contentType, fileSize }),
  });
  if (!res.ok) throw new Error(`Failed to start upload session (Status: ${res.status})`);
  const json = await res.json();
  return json.data;
}

export async function getPartUploadUrls(objectKey: string, uploadId: string, partNumbers: number[]): Promise<Array<{ partNumber: number; url: string }>> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/upload/multipart/part-urls`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ objectKey, uploadId, partNumbers }),
  });
  if (!res.ok) throw new Error(`Failed to sign upload parts (Status: ${res.status})`);
  const json = await res.json();
  return json.data.parts;
}

export async function listUploadedParts(objectKey: string, uploadId: string): Promise<Array<{ partNumber: number; etag: string; size: number }>> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/upload/multipart/list-parts?objectKey=${encodeURIComponent(objectKey)}&uploadId=${encodeURIComponent(uploadId)}`, {
    headers,
  });
  if (!res.ok) throw new Error(`Failed to check previously uploaded parts (Status: ${res.status})`);
  const json = await res.json();
  return json.data.parts;
}

export async function completeMultipartUpload(objectKey: string, uploadId: string, parts: Array<{ partNumber: number; etag: string }>): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/upload/multipart/complete`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ objectKey, uploadId, parts }),
  });
  if (!res.ok) throw new Error(`Failed to finalize upload (Status: ${res.status})`);
}

export async function abortMultipartUpload(objectKey: string, uploadId: string, videoId?: string): Promise<void> {
  const headers = await getAuthHeaders();
  await fetch(`${ADMIN_API_URL}/api/admin/upload/multipart/abort`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ objectKey, uploadId, videoId }),
  }).catch(() => {});
}

export async function confirmUpload(videoId: string, metadata: Record<string, any>): Promise<any> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${ADMIN_API_URL}/api/admin/upload/confirm/${videoId}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(metadata),
  });
  if (!res.ok) throw new Error(`Failed to complete publication (Status: ${res.status})`);
  return res.json();
}

/** Uploads a single part with real byte-level progress via XHR (fetch can't report upload progress). */
export function uploadPart(url: string, blob: Blob, onProgress: (loaded: number) => void, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort());
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader('ETag');
        if (!etag) {
          reject(new Error('R2 did not return an ETag for this part'));
          return;
        }
        resolve(etag);
      } else {
        reject(new Error(`Part upload failed (Status: ${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error uploading part'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));

    xhr.send(blob);
  });
}
