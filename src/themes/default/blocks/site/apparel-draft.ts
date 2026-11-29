import {
  ApparelTool,
  parseProcessingMode,
  ProcessingMode,
  ReferenceKind,
  referenceKinds,
  ApparelSettings,
} from '@/config/apparel';

// The photo a signed-out visitor picked, kept in their own browser while
// they sign in: Google sign-in reloads the page and email sign-up leaves
// it to verify the address, so without this the photo would be gone. It
// never leaves the browser and is dropped once uploaded or after a day.
// Files are stored as bytes, which older Safari handles more reliably
// than Blobs in IndexedDB. Every failure is silent: the visitor just
// picks the photo again.

const DB_NAME = 'apparel-draft';
const STORE = 'drafts';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface ApparelDraft {
  file: File;
  references: Partial<Record<ReferenceKind, File>>;
  processingMode: ProcessingMode;
  settings?: ApparelSettings;
}

interface StoredFile {
  bytes: ArrayBuffer;
  name: string;
  type: string;
}

interface StoredDraft {
  file: StoredFile;
  references: Partial<Record<ReferenceKind, StoredFile>>;
  processingMode: ProcessingMode;
  savedAt: number;
  settings?: ApparelSettings;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      // OAuth may unload this page: resolve only after the transaction commits.
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

const pack = async (file: File): Promise<StoredFile> => ({
  bytes: await file.arrayBuffer(),
  name: file.name,
  type: file.type,
});

const unpack = (stored: StoredFile) =>
  new File([stored.bytes], stored.name, { type: stored.type });

export async function saveDraft(tool: ApparelTool, draft: ApparelDraft) {
  try {
    const references: StoredDraft['references'] = {};
    for (const kind of referenceKinds) {
      const photo = draft.references[kind];
      if (photo) references[kind] = await pack(photo);
    }
    const stored: StoredDraft = {
      file: await pack(draft.file),
      references,
      processingMode: draft.processingMode,
      savedAt: Date.now(),
      settings: draft.settings,
    };
    await withStore('readwrite', (store) => store.put(stored, tool));
    return true;
  } catch {
    return false;
  }
}

export async function clearDraft(tool: ApparelTool) {
  try {
    await withStore('readwrite', (store) => store.delete(tool));
  } catch {}
}

export async function loadDraft(
  tool: ApparelTool
): Promise<ApparelDraft | null> {
  try {
    const stored = await withStore<StoredDraft | undefined>(
      'readonly',
      (store) => store.get(tool)
    );
    if (!stored) return null;
    if (!(Date.now() - stored.savedAt < MAX_AGE_MS)) {
      await clearDraft(tool);
      return null;
    }
    const references: ApparelDraft['references'] = {};
    for (const kind of referenceKinds) {
      const photo = stored.references?.[kind];
      if (photo) references[kind] = unpack(photo);
    }
    return {
      file: unpack(stored.file),
      references,
      processingMode: parseProcessingMode(stored.processingMode) ?? 'standard',
      settings: stored.settings,
    };
  } catch {
    return null;
  }
}

// Follow-up tools share the same local database and 24-hour expiry. Serialize
// files as bytes too (including color swatches); never persist signed URLs.
async function packTree(value: any): Promise<any> {
  if (value instanceof File) return { draftFile: await pack(value) };
  if (Array.isArray(value)) return Promise.all(value.map(packTree));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      await Promise.all(
        Object.entries(value)
          .filter(([key]) => key !== 'url' && key !== 'preview')
          .map(async ([key, v]) => [key, await packTree(v)])
      )
    );
  return value;
}
function unpackTree(value: any): any {
  if (value?.draftFile) return unpack(value.draftFile);
  if (Array.isArray(value)) return value.map(unpackTree);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, unpackTree(v)])
    );
  return value;
}
export async function saveFollowupDraft(
  tool: 'recolor' | 'onmodel',
  data: unknown
) {
  try {
    const value = { savedAt: Date.now(), data: await packTree(data) };
    await withStore('readwrite', (store) => store.put(value, tool));
    return true;
  } catch {
    return false;
  }
}
export async function loadFollowupDraft(tool: 'recolor' | 'onmodel') {
  try {
    const value = await withStore<any>('readonly', (store) => store.get(tool));
    if (!value || Date.now() - value.savedAt >= MAX_AGE_MS) {
      await withStore('readwrite', (store) => store.delete(tool));
      return null;
    }
    return unpackTree(value.data);
  } catch {
    return null;
  }
}
