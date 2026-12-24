"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { AssetType } from "@/lib/types";
import type { CorporateEvent } from "@/lib/market/corporate-events";
import {
  SYMBOL_JSON_TTL,
  corporateEventsCacheKey,
  peekJsonCache,
  readJsonCache,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";

/**
 * Corporate actions for chart markers. Events are static history — cache
 * aggressively and never block the chart on them.
 */
export function useCorporateEvents(
  symbol: string,
  assetType: AssetType,
  opts?: { enabled?: boolean },
) {
  const locale = useLocale();
  const qc = useQueryClient();
  const enabled =
    (opts?.enabled ?? true) &&
    Boolean(symbol.trim()) &&
    assetType !== "crypto";
  const key = queryKeys.symbol.corporateEvents(assetType, symbol, locale);
  const cacheKey = corporateEventsCacheKey(assetType, symbol, locale);
  const cached = peekJsonCache<CorporateEvent[]>(
    cacheKey,
    SYMBOL_JSON_TTL.corporateEvents,
  );

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void readJsonCache<CorporateEvent[]>(
      cacheKey,
      SYMBOL_JSON_TTL.corporateEvents,
    ).then((hit) => {
      if (cancelled || !hit?.length) return;
      qc.setQueryData<CorporateEvent[]>(key, (prev) =>
        prev && prev.length > 0 ? prev : hit,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, enabled, key, qc]);

  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const params = new URLSearchParams({ symbol, assetType, locale });
      const data = await fetchJson<{ events?: CorporateEvent[] }>(
        `/api/corporate-events?${params.toString()}`,
      );
      const events = data.events ?? [];
      if (events.length) {
        void writeJsonCache(cacheKey, events);
      }
      return events;
    },
    enabled,
    staleTime: 6 * 3600_000,
    gcTime: 24 * 3600_000,
    initialData: cached ?? undefined,
    retry: 1,
  });
}
