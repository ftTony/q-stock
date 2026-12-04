"use client";

import { useLocale } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { AssetType } from "@/lib/types";
import type { CorporateEvent } from "@/lib/market/corporate-events";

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
  return useQuery({
    queryKey: queryKeys.symbol.corporateEvents(assetType, symbol, locale),
    queryFn: async () => {
      const params = new URLSearchParams({ symbol, assetType, locale });
      const data = await fetchJson<{ events?: CorporateEvent[] }>(
        `/api/corporate-events?${params.toString()}`,
      );
      return data.events ?? [];
    },
    enabled:
      (opts?.enabled ?? true) &&
      Boolean(symbol.trim()) &&
      assetType !== "crypto",
    staleTime: 6 * 3600_000,
    gcTime: 24 * 3600_000,
    retry: 1,
  });
}
