"use client";

import { useCallback, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import type { IndexConstituentsPage } from "@/lib/market/providers/longbridge-constituents";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { AssetType } from "@/lib/types";
import { TEXT_SORT_KEYS, type SortDir, type SortKey } from "../constituents-model";

/** Paged fetch, symbol dedupe and client-side sorting. */
export function useConstituentsData({
  symbol,
  assetType,
}: {
  symbol: string;
  assetType: AssetType;
}) {
  const locale = useLocale();
  const [sortKey, setSortKey] = useState<SortKey>("percentChange");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const query = useInfiniteQuery({
    queryKey: queryKeys.symbol.constituents(assetType, symbol),
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      fetchJson<IndexConstituentsPage>(
        `/api/indices/constituents?symbol=${encodeURIComponent(symbol)}&assetType=${encodeURIComponent(assetType)}&nextKey=${encodeURIComponent(pageParam)}`,
      ),
    getNextPageParam: (last) =>
      last.hasMore && last.nextKey ? last.nextKey : undefined,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  // Cursor pages can overlap when quotes move between requests. Deduplicate
  // by symbol so a scrolled list never shows the same stock twice.
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? [])
      .flatMap((p) => p.constituents)
      .filter((row) => {
        const key = `${assetType}:${row.symbol}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [query.data, assetType]);
  const total = query.data?.pages[0]?.total ?? rows.length;

  const sorted = useMemo(() => {
    const sign = sortDir === "desc" ? -1 : 1;
    return [...rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "string" || typeof bv === "string") {
        return (
          sign *
          String(av ?? "").localeCompare(String(bv ?? ""), locale, {
            numeric: true,
            sensitivity: "base",
          })
        );
      }
      return sign * ((av ?? -Infinity) - (bv ?? -Infinity));
    });
  }, [rows, sortDir, sortKey, locale]);

  const toggleSortKey = useCallback(
    (key: SortKey) => {
      if (key === sortKey) {
        setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
        return;
      }
      setSortKey(key);
      setSortDir(TEXT_SORT_KEYS.has(key) ? "asc" : "desc");
    },
    [sortKey],
  );

  return {
    query,
    rows,
    total,
    sorted,
    sortKey,
    sortDir,
    toggleSortKey,
  };
}
