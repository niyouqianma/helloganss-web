import type { LcdFrame } from '../hid/types';

export interface LcdGalleryItem {
  id: string;
  name: string;
  updatedAt: number;
  frames: LcdFrame[];
}

interface StoredFrame {
  id: string;
  rgba: ArrayBuffer;
  delayMs: number;
  previewUrl: string;
}

interface StoredItem {
  id: string;
  name: string;
  updatedAt: number;
  frames: StoredFrame[];
}

const DB_NAME = 'helloganss_xs75t_lcd_db';
const STORE_NAME = 'gallery';
const DB_VERSION = 1;

let memoryFallback: LcdGalleryItem[] = [];

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function toStoredItem(item: LcdGalleryItem): StoredItem {
  return {
    id: item.id,
    name: item.name,
    updatedAt: item.updatedAt,
    frames: item.frames.map((f) => ({
      id: f.id,
      rgba: f.rgba.slice().buffer,
      delayMs: f.delayMs,
      previewUrl: f.previewUrl,
    })),
  };
}

function fromStoredItem(item: StoredItem): LcdGalleryItem {
  return {
    id: item.id,
    name: item.name,
    updatedAt: item.updatedAt,
    frames: item.frames.map((f) => ({
      id: f.id,
      rgba: new Uint8ClampedArray(f.rgba),
      delayMs: f.delayMs,
      previewUrl: f.previewUrl,
    })),
  };
}

export async function listGalleryItems(): Promise<LcdGalleryItem[]> {
  if (!hasIndexedDb()) return [...memoryFallback];
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredItem[]).map(fromStoredItem);
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [...memoryFallback];
  }
}

export async function saveGalleryItem(item: LcdGalleryItem): Promise<void> {
  if (!hasIndexedDb()) {
    const idx = memoryFallback.findIndex((x) => x.id === item.id);
    if (idx >= 0) memoryFallback[idx] = item;
    else memoryFallback.unshift(item);
    return;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(toStoredItem(item));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage errors gracefully
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback = memoryFallback.filter((x) => x.id !== id);
    return;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
