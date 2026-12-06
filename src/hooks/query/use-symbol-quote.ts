"use client";

import { useQuery, type Query } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { AssetType, Quote } from "@/lib/types";

type QuotePayload = { quote?: Quote | null };

type RefetchInterval =
  | number
  | false
  | ((query: Query<QuotePayload, Error>) => number | false | undefined);

export function useSymbolQuote(
  symbol: string,
  assetType: AssetType,
  opts?: {
    enabled?: boolean;
    refetchInterval?: RefetchInterval;
    initialQuote?: Quote | null;
    /** Prefer cache; skip remount refetch (search preview). */
    cacheOnlyMount?: boolean;
  },
) {
  const initial = opts?.initialQuote;
  const sym = symbol.toUpperCase().trim();
  return useQuery({
    queryKey: queryKeys.symbol.quote(assetType, sym),
    enabled: (opts?.enabled ?? true) && Boolean(sym),
    refetchInterval: opts?.refetchInterval,
    staleTime: 30_000,
    initialData:
      initial && initial.price > 0 ? { quote: initial } : undefined,
    refetchOnMount: opts?.cacheOnlyMount ? false : undefined,
    refetchOnWindowFocus: opts?.cacheOnlyMount ? false : undefined,
    queryFn: () =>
      fetchJson<QuotePayload>(
        `/api/quotes?symbol=${encodeURIComponent(sym)}&assetType=${assetType}`,
      ),
  });
}
