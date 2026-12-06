/**
 * Bounded IndexedDB + memory cache for JSON payloads on the symbol page
 * (company, earnings, corporate events, …).
 */

const DB_NAME = "qstock.symbol-json";
const DB_VERSION = 1;
const STORE = "entries";
const MAX_ENTRIES = 96;

export type JsonCacheRecord<T> = {
  key: string;
  value: T;
  savedAt: number;
};

const memory = new Map<string, JsonCacheRecord<unknown>>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onerror = () => resolve(null);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
    } catch {
      resolve(null);
    }
  });
}

function idbGet(key: string): Promise<JsonCacheRecord<unknown> | null> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction(STORE, "readonly");
          const req = tx.objectStore(STORE).get(key);
          req.onsuccess = () => {
            resolve((req.result as JsonCacheRecord<unknown> | undefined) ?? null);
          };
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

function idbPut(rec: JsonCacheRecord<unknown>): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve();
          return;
        }
        try {
          const tx = db.transaction(STORE, "readwrite");
          tx.objectStore(STORE).put(rec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      }),
  );
}

function idbGetAll(): Promise<JsonCacheRecord<unknown>[]> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve([]);
          return;
        }
        try {
          const tx = db.transaction(STORE, "readonly");
          const req = tx.objectStore(STORE).getAll();
          req.onsuccess = () => {
            resolve((req.result as JsonCacheRecord<unknown>[]) ?? []);
          };
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      }),
  );
}

function idbDelete(keys: string[]): Promise<void> {
  if (!keys.length) return Promise.resolve();
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve();
          return;
        }
        try {
          const tx = db.transaction(STORE, "readwrite");
          const store = tx.objectStore(STORE);
          for (const key of keys) store.delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      }),
  );
}

async function pruneIfNeeded(): Promise<void> {
  const rows = await idbGetAll();
  if (rows.length <= MAX_ENTRIES) return;
  const sorted = [...rows].sort((a, b) => a.savedAt - b.savedAt);
  const drop = sorted.slice(0, rows.length - MAX_ENTRIES).map((r) => r.key);
  await idbDelete(drop);
  for (const key of drop) memory.delete(key);
}

function isFresh(savedAt: number, ttlMs: number): boolean {
  return Date.now() - savedAt < ttlMs;
}

/** Sync memory peek. */
export function peekJsonCache<T>(key: string, ttlMs: number): T | null {
  const rec = memory.get(key);
  if (!rec || !isFresh(rec.savedAt, ttlMs)) return null;
  return rec.value as T;
}

export async function readJsonCache<T>(
  key: string,
  ttlMs: number,
): Promise<T | null> {
  const mem = peekJsonCache<T>(key, ttlMs);
  if (mem != null) return mem;
  const rec = await idbGet(key);
  if (!rec || !isFresh(rec.savedAt, ttlMs)) return null;
  memory.set(key, rec);
  return rec.value as T;
}

export async function writeJsonCache<T>(key: string, value: T): Promise<void> {
  const rec: JsonCacheRecord<unknown> = {
    key,
    value,
    savedAt: Date.now(),
  };
  memory.set(key, rec);
  await idbPut(rec);
  await pruneIfNeeded();
}

/** Namespaced helpers for symbol-page payloads. */
export const SYMBOL_JSON_TTL = {
  company: 12 * 3600_000,
  earnings: 6 * 3600_000,
  earningsMetrics: 6 * 3600_000,
  corporateEvents: 12 * 3600_000,
  news: 45 * 60_000,
  press: 12 * 3600_000,
  optionsMeta: 3600_000,
  optionsChain: 20 * 60_000,
  /** Short — quote bar reopen / search → symbol soft nav. */
  quote: 60_000,
} as const;

export function quoteCacheKey(assetType: string, symbol: string): string {
  return `quote:${assetType}:${symbol.toUpperCase()}`;
}

export function companyCacheKey(
  assetType: string,
  symbol: string,
  locale: string,
): string {
  return `company:${assetType}:${symbol.toUpperCase()}:${locale.toLowerCase().slice(0, 5)}`;
}

export function earningsCacheKey(assetType: string, symbol: string): string {
  return `earnings:${assetType}:${symbol.toUpperCase()}`;
}

export function earningsMetricsCacheKey(
  assetType: string,
  symbol: string,
): string {
  return `earnings-metrics:${assetType}:${symbol.toUpperCase()}`;
}

export function corporateEventsCacheKey(
  assetType: string,
  symbol: string,
  locale: string,
): string {
  return `corp-events:${assetType}:${symbol.toUpperCase()}:${locale.toLowerCase().slice(0, 5)}`;
}

export function newsCacheKey(
  assetType: string,
  symbol: string,
  locale: string,
): string {
  return `news:${assetType}:${symbol.toUpperCase()}:${locale.toLowerCase().slice(0, 5)}`;
}

export function pressCacheKey(
  assetType: string,
  symbol: string,
  locale: string,
): string {
  return `press:${assetType}:${symbol.toUpperCase()}:${locale.toLowerCase().slice(0, 5)}`;
}

export function optionsMetaCacheKey(
  assetType: string,
  symbol: string,
): string {
  return `options-meta:${assetType}:${symbol.toUpperCase()}`;
}

export function optionsChainCacheKey(
  assetType: string,
  symbol: string,
  expiry: string,
): string {
  return `options-chain:${assetType}:${symbol.toUpperCase()}:${expiry}`;
}
