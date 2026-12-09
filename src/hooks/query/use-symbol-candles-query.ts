"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import {
  classifyDataFetchError,
  type DataFetchKind,
} from "@/lib/network/classify-data-fetch-error";
import {
  peekCandleCacheMeta,
  readCandleCache,
  writeCandleCache,
} from "@/lib/symbol/candle-local-cache";
import { mergeCandleBars } from "@/lib/symbol/merge-candle-bars";
import { sanitizeCandleSeries } from "@/lib/symbol/candle-integrity";
import {
  isIntradayResolution,
  type AssetType,
  type CandleResolution,
  type OhlcvBar,
  type PriceAdjust,
} from "@/lib/types";

/** Soft cap after merges — keeps 1GB host from growing unbounded in-memory. */
const MAX_BARS_INTRADAY = 900;
const MAX_BARS_DAILY = 2200;
/** Broker failover can exceed the default 12s fetch budget when LB Connect hangs. */
const CANDLES_FETCH_TIMEOUT_MS = 25_000;

/** Stable empty array: `data ?? []` would allocate a new array every render
 * while loading, invalidating downstream memos that depend on `bars`. */
const EMPTY_BARS: OhlcvBar[] = [];

type CandlesPayload = {
  bars?: OhlcvBar[];
  /** FastAPI briefly returned this; keep as fallback. */
  candles?: OhlcvBar[];
  hasMore?: boolean;
};

function payloadBars(data: CandlesPayload): OhlcvBar[] {
  return data.bars ?? data.candles ?? [];
}

function candlesUrl(
  symbol: string,
  assetType: AssetType,
  resolution: CandleResolution,
  extras?: {
    from?: number;
    to?: number;
    indicators?: boolean;
    extendedHours?: boolean;
    adjust?: PriceAdjust;
  },
) {
  const params = new URLSearchParams({
    symbol,
    assetType,
    resolution,
  });
  if (extras?.from != null) params.set("from", String(extras.from));
  if (extras?.to != null) params.set("to", String(extras.to));
  if (extras?.indicators === false) params.set("indicators", "0");
  if (
    extras?.extendedHours &&
    assetType === "stock" &&
    isIntradayResolution(resolution)
  ) {
    params.set("extended", "1");
  }
  if (extras?.adjust) params.set("adjust", extras.adjust);
  return `/api/candles?${params.toString()}`;
}

export function useSymbolCandlesQuery(
  symbol: string,
  assetType: AssetType,
  resolution: CandleResolution,
  opts?: {
    initialBars?: OhlcvBar[] | null;
    /** US intraday: include pre/post/overnight bars. */
    includeExtendedHours?: boolean;
    /** Daily+ price adjustment for CN/HK equity candles (default forward). */
    adjust?: PriceAdjust;
  },
) {
  const qc = useQueryClient();
  const includeExtendedHours = Boolean(
    opts?.includeExtendedHours &&
      assetType === "stock" &&
      isIntradayResolution(resolution),
  );
  const adjust: PriceAdjust = opts?.adjust ?? "forward";
  const cacheParts = useMemo(
    () => ({
      assetType,
      symbol,
      resolution,
      extendedHours: includeExtendedHours,
      adjust,
    }),
    [assetType, symbol, resolution, includeExtendedHours, adjust],
  );
  const key = queryKeys.symbol.candles(
    assetType,
    symbol,
    resolution,
    includeExtendedHours,
    adjust,
  );
  const loadMoreLock = useRef(false);
  const [loadingMoreCandles, setLoadingMoreCandles] = useState(false);
  const [hasMoreCandles, setHasMoreCandles] = useState(true);
  const ssrBars =
    resolution === "D" && opts?.initialBars?.length
      ? opts.initialBars
      : undefined;
  const memoryHit = peekCandleCacheMeta(cacheParts);
  const initialBars = ssrBars ?? memoryHit?.bars;
  const initialUpdatedAt = ssrBars ? Date.now() : memoryHit?.savedAt;
  const hasWarmBars = Boolean(initialBars && initialBars.length >= 2);

  // Hydrate from IndexedDB so cold memory still paints before broker returns.
  useEffect(() => {
    if (!symbol.trim()) return;
    let cancelled = false;
    void readCandleCache(cacheParts).then((bars) => {
      if (cancelled || !bars?.length) return;
      qc.setQueryData<OhlcvBar[]>(key, (prev) =>
        prev && prev.length > 0 ? prev : bars,
      );
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key encodes cache identity
  }, [key, qc, symbol]);

  const intraday = isIntradayResolution(resolution);

  // After cache paint: one soft network refresh (daily has no poll interval).
  useEffect(() => {
    if (!symbol.trim() || !hasWarmBars) return;
    const delay = intraday ? 2800 : 1200;
    const timer = window.setTimeout(() => {
      void qc.refetchQueries({ queryKey: key, type: "active" });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [hasWarmBars, intraday, key, qc, symbol]);

  const maxBars = intraday ? MAX_BARS_INTRADAY : MAX_BARS_DAILY;

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      // Chart paints OHLC via klinecharts; API indicators payload is unused.
      const data = await fetchJson<CandlesPayload>(
        candlesUrl(symbol, assetType, resolution, {
          indicators: false,
          extendedHours: includeExtendedHours,
          adjust,
        }),
        { timeoutMs: CANDLES_FETCH_TIMEOUT_MS },
      );
      const next = sanitizeCandleSeries(payloadBars(data));
      const prev = qc.getQueryData<OhlcvBar[]>(key);
      const merged = mergeCandleBars(prev, next, maxBars, {
        onConflict: (conflict) => {
          console.warn("[candles] conflicting OHLC at timestamp", conflict.time);
        },
      });
      // Soft refresh must not clear "has more" if we still hold older history
      // or the API says more exists — otherwise left-pan stops forever.
      if (data.hasMore === false && merged.length <= next.length) {
        setHasMoreCandles(false);
      } else if (next.length > 0) {
        setHasMoreCandles(true);
      }
      if (merged.length) {
        void writeCandleCache(cacheParts, merged);
      }
      return merged;
    },
    enabled: Boolean(symbol.trim()),
    initialData: initialBars,
    initialDataUpdatedAt: initialUpdatedAt,
    staleTime: intraday ? 20_000 : 90_000,
    refetchInterval: intraday ? 45_000 : false,
    refetchOnWindowFocus: false,
    // Fresh memory/SSR → skip blocking mount fetch; soft refresh runs above.
    refetchOnMount: hasWarmBars ? false : true,
    // Never reuse bars across resolutions: daily midnights under a minute
    // period paint the whole x-axis as `00:00` while 1m/T is still loading.
    placeholderData: (previousData, previousQuery) => {
      if (!previousData?.length || !previousQuery) return undefined;
      const prevResolution = previousQuery.queryKey[4];
      if (prevResolution !== resolution) return undefined;
      return previousData;
    },
  });

  const loadMoreCandles = useCallback(
    async (earliestTime: number): Promise<OhlcvBar[]> => {
      if (loadMoreLock.current || !hasMoreCandles || !earliestTime) return [];
      loadMoreLock.current = true;
      setLoadingMoreCandles(true);
      try {
        const intra = isIntradayResolution(resolution);
        let to: number;
        let from: number;
        if (intra) {
          const chunkSec =
            resolution === "5" ? 2 * 86400 : resolution === "1" ? 86400 : 86400;
          to = earliestTime - 60;
          from = to - chunkSec;
        } else {
          const chunkDays =
            resolution === "D"
              ? 280
              : resolution === "W"
                ? 1200
                : resolution === "Q" || resolution === "M"
                  ? 1200
                  : 2500;
          to = earliestTime - 86400;
          from = to - chunkDays * 86400;
        }
        if (to <= 0 || from >= to) {
          setHasMoreCandles(false);
          return [];
        }
        const data = await fetchJson<CandlesPayload>(
          candlesUrl(symbol, assetType, resolution, {
            from,
            to,
            indicators: false,
            extendedHours: includeExtendedHours,
            adjust,
          }),
          { timeoutMs: CANDLES_FETCH_TIMEOUT_MS },
        );
        const older = sanitizeCandleSeries(payloadBars(data));
        if (!older.length) {
          setHasMoreCandles(false);
          return [];
        }
        let mergedOut: OhlcvBar[] = [];
        qc.setQueryData<OhlcvBar[]>(key, (prev = []) => {
          // Load-more prepends older history; mergeCandleBars expects a recent
          // soft-refresh window as `next`, so merge by timestamp here.
          const byTime = new Map<number, OhlcvBar>();
          for (const b of older) byTime.set(b.time, b);
          for (const b of prev) byTime.set(b.time, b);
          const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
          const capped =
            merged.length > maxBars
              ? merged.slice(merged.length - maxBars)
              : merged;
          if (
            older.length < 5 ||
            data.hasMore === false ||
            capped.length >= maxBars
          ) {
            setHasMoreCandles(false);
          }
          mergedOut = capped;
          return capped;
        });
        if (mergedOut.length) {
          void writeCandleCache(cacheParts, mergedOut);
        }
        return older;
      } catch {
        // Transient network errors must not permanently disable left-pan.
        return [];
      } finally {
        setLoadingMoreCandles(false);
        setTimeout(() => {
          loadMoreLock.current = false;
        }, 400);
      }
    },
    [
      symbol,
      assetType,
      resolution,
      includeExtendedHours,
      adjust,
      hasMoreCandles,
      qc,
      key,
      cacheParts,
      maxBars,
    ],
  );

  const bars = query.data ?? EMPTY_BARS;
  const candlesError = query.isError && bars.length === 0;
  const candlesErrorKind: DataFetchKind | null = candlesError
    ? classifyDataFetchError(
        query.error,
        typeof navigator === "undefined" ? true : navigator.onLine !== false,
      )
    : null;

  return {
    bars,
    // Overlay while fetching a period with no bars yet (avoids empty remount flash).
    loadingChart: query.isFetching && bars.length === 0,
    loadingMoreCandles,
    hasMoreCandles,
    loadMoreCandles,
    /** Soft pull when live ticks jump ahead of REST history. */
    refetchCandles: query.refetch,
    candlesError,
    candlesErrorKind,
    /** Cache / last successful fetch time (ms) — for offline "as of" labels. */
    candlesUpdatedAt: query.dataUpdatedAt || null,
  };
}
