// Persists only upload METADATA across tab closes/reloads — never the file bytes
// (a multi-gigabyte video has no business sitting duplicated in IndexedDB). On
// resume the user re-selects the same file; it's matched via fingerprintFile()
// and only the parts R2 doesn't already have get re-sent.

const DB_NAME = 'sawaflix-admin-uploads';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';

export type UploadSessionStatus = 'uploading' | 'paused' | 'completed' | 'error';

export interface UploadSession {
  sessionId: string;
  videoId: string;
  objectKey: string;
  uploadId: string;
  fileName: string;
  fileSize: number;
  fileLastModified: number;
  contentType: string;
  chunkSize: number;
  totalParts: number;
  completedParts: Record<number, { etag: string; size: number }>;
  metadata: Record<string, any>;
  status: UploadSessionStatus;
  errorMessage?: string;
  createdAt: number;
  updatedAt: number;
}

export function fingerprintFile(file: File) {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

export function sessionFingerprint(session: UploadSession) {
  return `${session.fileName}::${session.fileSize}::${session.fileLastModified}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'sessionId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveSession(session: UploadSession): Promise<void> {
  await withStore('readwrite', (store) => store.put(session));
}

export async function getSession(sessionId: string): Promise<UploadSession | undefined> {
  return withStore('readonly', (store) => store.get(sessionId));
}

export async function getAllSessions(): Promise<UploadSession[]> {
  return withStore('readonly', (store) => store.getAll());
}

export async function deleteSession(sessionId: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(sessionId));
}
