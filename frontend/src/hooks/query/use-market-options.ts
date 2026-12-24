"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import type { OptionChainStats } from "@/lib/market/providers/futu-options";
import {
  SYMBOL_JSON_TTL,
  optionsChainCacheKey,
  optionsMetaCacheKey,
  peekJsonCache,
  readJsonCache,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import type { AssetType } from "@/lib/types";

type OptionsMeta = {
  unavailable?: boolean;
  code?: string;
  detail?: string;
  expiries?: string[];
  stats?: OptionChainStats;
};

type OptionsChain = OptionsMeta & {
  calls?: unknown[];
  puts?: unknown[];
};

export function useMarketOptionsMeta(
  symbol: string,
  assetType: AssetType,
  enabled = true,
) {
  const qc = useQueryClient();
  const key = ["market", "options-meta", assetType, symbol] as const;
  const cacheKey = optionsMetaCacheKey(assetType, symbol);
  const cached = peekJsonCache<OptionsMeta>(
    cacheKey,
    SYMBOL_JSON_TTL.optionsMeta,
  );

  useEffect(() => {
    if (!enabled || !symbol.trim()) return;
    let cancelled = false;
    void readJsonCache<OptionsMeta>(
      cacheKey,
      SYMBOL_JSON_TTL.optionsMeta,
    ).then((hit) => {
      if (cancelled || !hit) return;
      qc.setQueryData<OptionsMeta>(key, (prev) => prev ?? hit);
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, enabled, key, qc, symbol]);

  return useQuery({
    queryKey: key,
    enabled: enabled && Boolean(symbol.trim()),
    staleTime: 60_000,
    gcTime: 3600_000,
    initialData: cached ?? undefined,
    queryFn: async () => {
      const data = await fetchJson<OptionsMeta>(
        `/api/market/options?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
      );
      if (data && (data.expiries?.length || data.unavailable)) {
        void writeJsonCache(cacheKey, data);
      }
      return data;
    },
  });
}

export function useMarketOptionsChain(opts: {
  symbol: string;
  assetType: AssetType;
  expiry: string | null;
  /** Unused for cache identity — spot ticks must not remount the chain. */
  spot?: number;
  enabled?: boolean;
}) {
  const { symbol, assetType, expiry, enabled = true } = opts;
  const qc = useQueryClient();
  const active = enabled && Boolean(expiry) && Boolean(symbol.trim());
  const key = ["market", "options", assetType, symbol, expiry] as const;
  const cacheKey =
    expiry != null ? optionsChainCacheKey(assetType, symbol, expiry) : "";
  const cached =
    expiry != null
      ? peekJsonCache<OptionsChain>(cacheKey, SYMBOL_JSON_TTL.optionsChain)
      : null;

  useEffect(() => {
    if (!active || !cacheKey) return;
    let cancelled = false;
    void readJsonCache<OptionsChain>(
      cacheKey,
      SYMBOL_JSON_TTL.optionsChain,
    ).then((hit) => {
      if (cancelled || !hit) return;
      const hasRows =
        (hit.calls?.length ?? 0) > 0 || (hit.puts?.length ?? 0) > 0;
      if (!hasRows && !hit.unavailable) return;
      qc.setQueryData<OptionsChain>(key, (prev) => {
        if (
          prev &&
          ((prev.calls?.length ?? 0) > 0 || (prev.puts?.length ?? 0) > 0)
        ) {
          return prev;
        }
        return hit;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [active, cacheKey, key, qc]);

  return useQuery({
    // Do not put live `spot` in the key — quote ticks would thrash isLoading → skeleton.
    queryKey: key,
    enabled: active,
    staleTime: 30_000,
    gcTime: 3600_000,
    placeholderData: (prev) => prev,
    initialData: cached ?? undefined,
    queryFn: async () => {
      const qs = new URLSearchParams({
        symbol,
        assetType,
        expiry: expiry!,
      });
      const data = await fetchJson<OptionsChain>(`/api/market/options?${qs}`);
      const hasRows =
        (data.calls?.length ?? 0) > 0 || (data.puts?.length ?? 0) > 0;
      if (hasRows || data.unavailable) {
        void writeJsonCache(cacheKey, data);
      }
      return data;
    },
  });
}
