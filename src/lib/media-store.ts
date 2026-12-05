const DB_NAME = 'ranklab-local-media';
const STORE_NAME = 'assets';
const DB_VERSION = 1;

export type LocalMedia = {
  id: string;
  blob: Blob;
  name: string;
  type: 'image' | 'video';
  createdAt: number;
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local media storage.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local media storage.'));
  });
}

export async function saveLocalMedia(file: File): Promise<LocalMedia> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const videoExtensions = ['mp4', 'm4v', 'mov', 'webm'];
  const imageExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const type = file.type.startsWith('video/') || videoExtensions.includes(extension)
    ? 'video'
    : file.type.startsWith('image/') || imageExtensions.includes(extension)
      ? 'image'
      : null;
  if (!type) throw new Error(`${file.name} is not a supported image or video.`);
  if (file.size > 500 * 1024 * 1024) throw new Error(`${file.name} is larger than the 500 MB per-file limit.`);
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const record: LocalMedia = { id, blob: file, name: file.name, type, createdAt: Date.now() };
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save this file in your browser.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Saving this file was cancelled.'));
  });
  database.close();
  return record;
}

export async function getLocalMedia(id: string): Promise<LocalMedia | undefined> {
  const database = await openDatabase();
  const record = await new Promise<LocalMedia | undefined>((resolve, reject) => {
    const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result as LocalMedia | undefined);
    request.onerror = () => reject(request.error ?? new Error('Could not load a saved media file.'));
  });
  database.close();
  return record;
}

export async function deleteLocalMedia(id: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove this media file.'));
  });
  database.close();
}
