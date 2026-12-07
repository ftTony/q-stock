"use client";

import { useMemo } from "react";
import {
  useQueries,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { SearchHit } from "@/components/layout/global-symbol-search-shared";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import {
  quoteCacheKey,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import type { AssetType, Quote } from "@/lib/types";

const LIST_CAP = 12;
/** Reuse per-symbol quote cache within this window — no batch refetch. */
const QUOTE_STALE_MS = 30_000;

export type SearchListQuote = {
  price: number;
  change: number;
  percentChange: number;
};

type QuotePayload = { quote?: Quote | null };
type BatchPayload = { quotes?: Quote[] };

function toListQuote(q: Quote): SearchListQuote | null {
  if (!(q.price > 0)) return null;
  return {
    price: q.price,
    change: q.change,
    percentChange: q.percentChange,
  };
}

function readCached(
  qc: QueryClient,
  assetType: AssetType,
  symbol: string,
): { quote: SearchListQuote; fresh: boolean } | null {
  const key = queryKeys.symbol.quote(assetType, symbol);
  const data = qc.getQueryData<QuotePayload>(key);
  const quote = data?.quote ? toListQuote(data.quote) : null;
  if (!quote) return null;
  const updatedAt = qc.getQueryState(key)?.dataUpdatedAt ?? 0;
  return {
    quote,
    fresh: Date.now() - updatedAt < QUOTE_STALE_MS,
  };
}

function seedQuoteCache(
  qc: QueryClient,
  assetType: AssetType,
  quotes: Quote[],
) {
  for (const q of quotes) {
    if (!(q.price > 0)) continue;
    const sym = q.symbol.toUpperCase();
    const payload = { quote: q };
    qc.setQueryData(queryKeys.symbol.quote(assetType, sym), payload);
    // Warm IDB so symbol-page reopen can paint before REST.
    void writeJsonCache(quoteCacheKey(assetType, sym), payload);
  }
}

/**
 * Quotes for the visible search/hot list.
 * Prefers fresh per-symbol React Query cache; batch-fetches only the rest.
 */
export function useSearchListQuotes(
  hits: SearchHit[],
  enabled: boolean,
): Map<string, SearchListQuote> {
  const qc = useQueryClient();
  const capped = useMemo(() => hits.slice(0, LIST_CAP), [hits]);

  const { seeded, missingEntries } = useMemo(() => {
    const seeded = new Map<string, SearchListQuote>();
    const missing = new Map<AssetType, string[]>();
    if (!enabled) return { seeded, missingEntries: [] as [AssetType, string[]][] };

    for (const h of capped) {
      const sym = h.symbol.toUpperCase();
      const mapKey = `${h.assetType}:${sym}`;
      const hit = readCached(qc, h.assetType, sym);
      if (hit) {
        seeded.set(mapKey, hit.quote);
        if (hit.fresh) continue;
      }
      const list = missing.get(h.assetType) ?? [];
      if (!list.includes(sym)) list.push(sym);
      missing.set(h.assetType, list);
    }
    return { seeded, missingEntries: [...missing.entries()] };
  }, [capped, enabled, qc]);

  const results = useQueries({
    queries: missingEntries.map(([assetType, symbols]) => ({
      queryKey: [
        "search",
        "listQuotes",
        assetType,
        symbols.join(","),
      ] as const,
      enabled: enabled && symbols.length > 0,
      staleTime: QUOTE_STALE_MS,
      gcTime: 5 * 60_000,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      queryFn: async () => {
        const data = await fetchJson<BatchPayload>(
          `/api/quotes?assetType=${encodeURIComponent(assetType)}&symbols=${encodeURIComponent(symbols.join(","))}`,
        );
        const quotes = data.quotes ?? [];
        seedQuoteCache(qc, assetType, quotes);
        return quotes;
      },
    })),
  });

  return useMemo(() => {
    const out = new Map(seeded);
    for (let i = 0; i < missingEntries.length; i++) {
      const [assetType] = missingEntries[i]!;
      const quotes = results[i]?.data ?? [];
      for (const q of quotes) {
        const list = toListQuote(q);
        if (!list) continue;
        out.set(`${assetType}:${q.symbol.toUpperCase()}`, list);
      }
    }
    return out;
  }, [seeded, missingEntries, results]);
}
