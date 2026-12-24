/**
 * Bounded IndexedDB cache for historical candles.
 * Keyed by symbol + resolution + adjust + session; TTL by resolution class.
 */

import {
  isIntradayResolution,
  type AssetType,
  type CandleResolution,
  type OhlcvBar,
  type PriceAdjust,
} from "@/lib/types";

const DB_NAME = "qstock.candles";
const DB_VERSION = 1;
const STORE = "bars";

/** Soft cap on cached series count (LRU by savedAt). */
const MAX_ENTRIES = 48;

const MAX_BARS_INTRADAY = 900;
const MAX_BARS_DAILY = 2200;

const TTL_INTRADAY_MS = 2 * 60_000;
const TTL_DAILY_MS = 60 * 60_000;

export type CandleCacheKeyParts = {
  assetType: AssetType;
  symbol: string;
  resolution: CandleResolution;
  extendedHours?: boolean;
  adjust?: PriceAdjust;
};

type CandleCacheRecord = {
  key: string;
  bars: OhlcvBar[];
  savedAt: number;
};

/** Session-local mirror so the same tab can hydrate without waiting on IDB. */
const memory = new Map<string, CandleCacheRecord>();

export function candleCacheKey(parts: CandleCacheKeyParts): string {
  const sym = parts.symbol.toUpperCase().trim();
  const ext = parts.extendedHours ? "ext" : "reg";
  const adjust = parts.adjust ?? "forward";
  return `${parts.assetType}:${sym}:${parts.resolution}:${ext}:${adjust}`;
}

function ttlMs(resolution: CandleResolution): number {
  return isIntradayResolution(resolution) ? TTL_INTRADAY_MS : TTL_DAILY_MS;
}

function maxBars(resolution: CandleResolution): number {
  return isIntradayResolution(resolution) ? MAX_BARS_INTRADAY : MAX_BARS_DAILY;
}

function trimBars(bars: OhlcvBar[], resolution: CandleResolution): OhlcvBar[] {
  const limit = maxBars(resolution);
  if (bars.length <= limit) return bars;
  return bars.slice(bars.length - limit);
}

function isFresh(rec: CandleCacheRecord, resolution: CandleResolution): boolean {
  return Date.now() - rec.savedAt < ttlMs(resolution);
}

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

function idbGet(key: string): Promise<CandleCacheRecord | null> {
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
            resolve((req.result as CandleCacheRecord | undefined) ?? null);
          };
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

function idbPut(rec: CandleCacheRecord): Promise<void> {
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
          store.put(rec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      }),
  );
}

function idbGetAllKeys(): Promise<string[]> {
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
            const rows = (req.result as CandleCacheRecord[]) ?? [];
            resolve(rows.map((r) => r.key));
          };
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      }),
  );
}

function idbGetAll(): Promise<CandleCacheRecord[]> {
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
            resolve((req.result as CandleCacheRecord[]) ?? []);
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

/** Sync memory hit (same session). */
export function peekCandleCache(
  parts: CandleCacheKeyParts,
): OhlcvBar[] | null {
  return peekCandleCacheMeta(parts)?.bars ?? null;
}

/** Sync memory hit with savedAt — for React Query initialDataUpdatedAt. */
export function peekCandleCacheMeta(
  parts: CandleCacheKeyParts,
): { bars: OhlcvBar[]; savedAt: number } | null {
  const key = candleCacheKey(parts);
  const rec = memory.get(key);
  if (!rec?.bars?.length || !isFresh(rec, parts.resolution)) return null;
  return { bars: rec.bars, savedAt: rec.savedAt };
}

/** Async IDB (+ memory) read; stale entries are ignored. */
export async function readCandleCache(
  parts: CandleCacheKeyParts,
): Promise<OhlcvBar[] | null> {
  const key = candleCacheKey(parts);
  const mem = memory.get(key);
  if (mem?.bars?.length && isFresh(mem, parts.resolution)) return mem.bars;

  const rec = await idbGet(key);
  if (!rec?.bars?.length || !isFresh(rec, parts.resolution)) return null;
  memory.set(key, rec);
  return rec.bars;
}

/** Persist bars (trimmed); fire-and-forget safe. */
export async function writeCandleCache(
  parts: CandleCacheKeyParts,
  bars: OhlcvBar[],
): Promise<void> {
  if (!bars.length) return;
  const key = candleCacheKey(parts);
  const trimmed = trimBars(bars, parts.resolution);
  const rec: CandleCacheRecord = {
    key,
    bars: trimmed,
    savedAt: Date.now(),
  };
  memory.set(key, rec);
  await idbPut(rec);
  await pruneIfNeeded();
}
