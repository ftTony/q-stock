"use client";

import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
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
  const initialBars =
    resolution === "D" && opts?.initialBars?.length
      ? opts.initialBars
      : undefined;

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const data = await fetchJson<CandlesPayload>(
        candlesUrl(symbol, assetType, resolution, {
          extendedHours: includeExtendedHours,
          adjust,
        }),
      );
      const next = payloadBars(data);
      setHasMoreCandles(next.length > 0 && data.hasMore !== false);
      return next;
    },
    enabled: Boolean(symbol.trim()),
    initialData: initialBars,
    // Daily+ bars change slowly; intraday stays on global 30s default.
    staleTime: isIntradayResolution(resolution) ? 30_000 : 90_000,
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
        );
        const older = payloadBars(data);
        if (!older.length) {
          setHasMoreCandles(false);
          return [];
        }
        const maxBars = intra ? MAX_BARS_INTRADAY : MAX_BARS_DAILY;
        qc.setQueryData<OhlcvBar[]>(key, (prev = []) => {
          const byTime = new Map<number, OhlcvBar>();
          for (const b of older) byTime.set(b.time, b);
          for (const b of prev) byTime.set(b.time, b);
          const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
          if (
            older.length < 5 ||
            data.hasMore === false ||
            merged.length >= maxBars
          ) {
            setHasMoreCandles(false);
          }
          return merged;
        });
        return older;
      } catch {
        setHasMoreCandles(false);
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
    ],
  );

  const bars = query.data ?? EMPTY_BARS;
  return {
    bars,
    // Overlay while fetching a period with no bars yet (avoids empty remount flash).
    loadingChart: query.isFetching && bars.length === 0,
    loadingMoreCandles,
    hasMoreCandles,
    loadMoreCandles,
  };
}
