"use client";

import { useEffect, useState } from "react";
import {
  closesFromBars,
  loadSearchPreviewCloses,
  SEARCH_PREVIEW_RESOLUTION,
} from "@/components/layout/search-preview-spark-load";
import { fetchJson } from "@/lib/query/fetch-json";
import {
  peekCandleCache,
  writeCandleCache,
} from "@/lib/symbol/candle-local-cache";
import type { AssetType, OhlcvBar } from "@/lib/types";

export type SearchPreviewSparkState = {
  closes: number[] | null;
  loading: boolean;
};

/**
 * One active search-preview series via candle memory + network.
 * Does not abort in-flight fetches on unmount (broker 5m can take >10s);
 * discarded mounts simply ignore the result while the shared request fills cache.
 */
export function useSearchPreviewSpark(
  symbol: string,
  assetType: AssetType,
  enabled: boolean,
): SearchPreviewSparkState {
  const [closes, setCloses] = useState<number[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !symbol.trim()) {
      setCloses(null);
      setLoading(false);
      return;
    }

    let alive = true;
    const peeked = peekCandleCache({
      assetType,
      symbol,
      resolution: SEARCH_PREVIEW_RESOLUTION,
    });
    const dailyPeek = peekCandleCache({
      assetType,
      symbol,
      resolution: "D",
    });
    // Memory hit → paint and skip network (TTL already enforced by peek).
    if (peeked && peeked.length >= 2) {
      setCloses(closesFromBars(peeked));
      setLoading(false);
      return () => {
        alive = false;
      };
    }
    if (dailyPeek && dailyPeek.length >= 2) {
      setCloses(closesFromBars(dailyPeek));
      setLoading(false);
      return () => {
        alive = false;
      };
    }

    setCloses(null);
    setLoading(true);

    void loadSearchPreviewCloses(
      { assetType, symbol },
      {
        peek: peekCandleCache,
        write: writeCandleCache,
        fetchBars: async (url, signal) => {
          const data = await fetchJson<{ bars?: OhlcvBar[] }>(url, {
            signal,
          });
          return data.bars ?? [];
        },
      },
    )
      .then((result) => {
        if (!alive) return;
        setCloses(result.closes);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setCloses((prev) => prev ?? []);
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [assetType, enabled, symbol]);

  return { closes, loading };
}
