import {
  candleCacheKey,
  type CandleCacheKeyParts,
} from "@/lib/symbol/candle-local-cache";
import type { AssetType, OhlcvBar } from "@/lib/types";

/** Prefer 5m; fall back to daily when intraday is empty or too slow. */
export const SEARCH_PREVIEW_RESOLUTION = "5" as const;
export const SEARCH_PREVIEW_FALLBACK_RESOLUTION = "D" as const;
export const SEARCH_PREVIEW_MAX_BARS = 48;
export const SEARCH_PREVIEW_LOOKBACK_SEC = 2 * 24 * 3600;
/** Don't wait forever on cold 5m when broker connect is degraded. */
export const SEARCH_PREVIEW_FETCH_MS = 8_000;

export function searchPreviewCandleParts(
  assetType: AssetType,
  symbol: string,
  resolution: "5" | "D" = SEARCH_PREVIEW_RESOLUTION,
): CandleCacheKeyParts {
  return { assetType, symbol, resolution };
}

export function closesFromBars(
  bars: OhlcvBar[],
  max = SEARCH_PREVIEW_MAX_BARS,
): number[] {
  return bars
    .slice(-max)
    .map((b) => b.close)
    .filter((c) => Number.isFinite(c));
}

export type SearchSparkLoadDeps = {
  peek: (parts: CandleCacheKeyParts) => OhlcvBar[] | null;
  /** Optional — never block the spark on IDB. */
  read?: (parts: CandleCacheKeyParts) => Promise<OhlcvBar[] | null>;
  write: (parts: CandleCacheKeyParts, bars: OhlcvBar[]) => Promise<void>;
  fetchBars: (url: string, signal?: AbortSignal) => Promise<OhlcvBar[]>;
  now?: () => number;
  fetchTimeoutMs?: number;
};

function candlesUrl(
  assetType: AssetType,
  symbol: string,
  resolution: "5" | "D",
  nowSec: number,
) {
  if (resolution === "D") {
    return `/api/candles?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&resolution=D&indicators=0&adjust=forward`;
  }
  const to = nowSec;
  const from = to - SEARCH_PREVIEW_LOOKBACK_SEC;
  return `/api/candles?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&resolution=5&indicators=0&from=${from}&to=${to}`;
}

const inflight = new Map<
  string,
  Promise<{ closes: number[]; fromNetwork: boolean }>
>();

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(
      () => reject(new DOMException("Timeout", "TimeoutError")),
      ms,
    );
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (err) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

async function fetchSeries(
  parts: CandleCacheKeyParts,
  resolution: "5" | "D",
  deps: SearchSparkLoadDeps,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<number[]> {
  const keyParts = { ...parts, resolution };
  const peeked = deps.peek(keyParts);
  if (peeked?.length) return closesFromBars(peeked);

  const nowSec = Math.floor((deps.now?.() ?? Date.now()) / 1000);
  const bars = await withTimeout(
    deps.fetchBars(
      candlesUrl(parts.assetType, parts.symbol, resolution, nowSec),
      signal,
    ),
    timeoutMs,
    signal,
  );
  if (bars.length) void deps.write(keyParts, bars);
  return closesFromBars(bars);
}

function firstClosesAtLeast2(
  promises: Array<Promise<number[]>>,
): Promise<number[]> {
  return new Promise((resolve, reject) => {
    let pending = promises.length;
    let lastErr: unknown;
    if (pending === 0) {
      resolve([]);
      return;
    }
    for (const p of promises) {
      p.then((closes) => {
        if (closes.length >= 2) {
          resolve(closes);
          return;
        }
        pending -= 1;
        if (pending === 0) resolve(closes);
      }).catch((err) => {
        lastErr = err;
        pending -= 1;
        if (pending === 0) {
          if (lastErr) reject(lastErr);
          else resolve([]);
        }
      });
    }
  });
}

/**
 * Resolve spark closes for search palette preview.
 * memory → race network 5m + daily (paint first usable series). Shared in-flight.
 */
export async function loadSearchPreviewCloses(
  target: { assetType: AssetType; symbol: string },
  deps: SearchSparkLoadDeps,
  signal?: AbortSignal,
): Promise<{ closes: number[]; fromNetwork: boolean }> {
  const parts = searchPreviewCandleParts(target.assetType, target.symbol);
  const key = candleCacheKey(parts);
  const existing = inflight.get(key);
  if (existing) return existing;

  const timeoutMs = deps.fetchTimeoutMs ?? SEARCH_PREVIEW_FETCH_MS;

  const task = (async () => {
    const five = deps.peek(parts);
    if (five && five.length >= 2) {
      return { closes: closesFromBars(five), fromNetwork: false };
    }

    const dailyParts = searchPreviewCandleParts(
      target.assetType,
      target.symbol,
      SEARCH_PREVIEW_FALLBACK_RESOLUTION,
    );
    const dailyPeek = deps.peek(dailyParts);
    if (dailyPeek && dailyPeek.length >= 2) {
      // Paint daily immediately; soft-warm 5m in background for next visit.
      void fetchSeries(
        parts,
        SEARCH_PREVIEW_RESOLUTION,
        deps,
        undefined,
        timeoutMs,
      ).catch(() => undefined);
      return { closes: closesFromBars(dailyPeek), fromNetwork: false };
    }

    try {
      const closes = await firstClosesAtLeast2([
        fetchSeries(
          parts,
          SEARCH_PREVIEW_RESOLUTION,
          deps,
          signal,
          timeoutMs,
        ),
        fetchSeries(
          parts,
          SEARCH_PREVIEW_FALLBACK_RESOLUTION,
          deps,
          signal,
          timeoutMs,
        ),
      ]);
      return { closes, fromNetwork: true };
    } catch (err) {
      if (signal?.aborted) throw err;
      return { closes: [], fromNetwork: true };
    }
  })().finally(() => {
    inflight.delete(key);
  });

  inflight.set(key, task);
  return task;
}

/** Test helper — clear shared in-flight map. */
export function resetSearchPreviewInflightForTests() {
  inflight.clear();
}
