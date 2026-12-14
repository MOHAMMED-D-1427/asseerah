const DB_NAME = "asseerah_offline_audio";
const DB_VERSION = 1;
const AUDIO_STORE = "audios";
const META_STORE = "meta";

let dbPromise = null;

export function isIndexedDBSupported() {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openAudioDB() {
  if (!isIndexedDBSupported()) {
    return Promise.reject(new Error("IndexedDB is not supported in this browser."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: "filename" });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "filename" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open IndexedDB."));
    };
  });

  return dbPromise;
}

export async function getDownloadedMetaMap() {
  if (!isIndexedDBSupported()) return new Map();
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, "readonly");
      const store = tx.objectStore(META_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const map = new Map();
        const records = Array.isArray(req.result) ? req.result : [];
        for (const item of records) {
          if (item && typeof item.filename === "string") {
            map.set(item.filename, item);
          }
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return new Map();
  }
}

export async function getDownloadedAudioBlob(filename) {
  if (!isIndexedDBSupported() || !filename) return null;
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readonly");
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.get(filename);
      req.onsuccess = () => {
        const record = req.result;
        resolve(record?.blob instanceof Blob ? record.blob : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveDownloadedAudio(filename, blob) {
  const db = await openAudioDB();
  const meta = {
    filename,
    size: blob.size,
    mimeType: blob.type || "audio/mpeg",
    downloadedAt: Date.now(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction([AUDIO_STORE, META_STORE], "readwrite");
    tx.objectStore(AUDIO_STORE).put({ filename, blob });
    tx.objectStore(META_STORE).put(meta);
    tx.oncomplete = () => resolve(meta);
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save audio in IndexedDB."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

export async function deleteDownloadedAudio(filename) {
  if (!isIndexedDBSupported() || !filename) return;
  const db = await openAudioDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([AUDIO_STORE, META_STORE], "readwrite");
    tx.objectStore(AUDIO_STORE).delete(filename);
    tx.objectStore(META_STORE).delete(filename);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to delete audio from IndexedDB."));
  });
}

export function formatFileSizeArabic(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}
