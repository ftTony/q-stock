"use client";

import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type {
  ScreenerFilters,
  ScreenerMarket,
  ScreenerPage,
} from "@/lib/market/screener-model";

type Options = {
  market: ScreenerMarket;
  filters: ScreenerFilters;
  enabled?: boolean;
};

/**
 * Cursor-paged screener with infinite scroll. Sorting is applied client-side
 * (like the index-constituents table), so changing the sort must not change
 * the query key and refetch from page one.
 */
export function useScreener({ market, filters, enabled = true }: Options) {
  const key = useMemo(
    () => JSON.stringify({ market, filters }),
    [market, filters],
  );

  const query = useInfiniteQuery({
    queryKey: queryKeys.market.screener(key),
    enabled,
    initialPageParam: "",
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        assetType: market,
        nextKey: pageParam,
        pageSize: "25",
        sortField: "percentChange",
        sortDirection: "desc",
      });
      if (filters.preset) params.set("preset", filters.preset);
      if (filters.ranges) {
        params.set("ranges", JSON.stringify(filters.ranges));
      }
      return fetchJson<ScreenerPage>(`/api/screener?${params.toString()}`);
    },
    getNextPageParam: (last) => (last.hasMore ? last.nextKey : undefined),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const rows = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap((page) => page.rows ?? [])
      .filter((row) => {
        if (!row.symbol || seen.has(row.symbol)) return false;
        seen.add(row.symbol);
        return true;
      });
  }, [query.data]);

  return {
    query,
    rows,
    total: query.data?.pages[0]?.total ?? rows.length,
    source: query.data?.pages[0]?.source,
  };
}
