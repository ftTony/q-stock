"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import {
  SYMBOL_JSON_TTL,
  peekJsonCache,
  quoteCacheKey,
  readJsonCache,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import type { AssetType, Quote } from "@/lib/types";
import { mergeQuoteIntegrity } from "@/lib/market/quote-integrity";

type QuotePayload = { quote?: Quote | null };

type RefetchInterval =
  | number
  | false
  | ((query: Query<QuotePayload, Error>) => number | false | undefined);

/**
 * Live quote for a symbol.
 * Seeds from memory / IDB when fresh so symbol-page reopen paints before REST.
 * Poll / later refetches always hit the network.
 */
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
  const qc = useQueryClient();
  const initial = opts?.initialQuote;
  const sym = symbol.toUpperCase().trim();
  const enabled = (opts?.enabled ?? true) && Boolean(sym);
  const key = queryKeys.symbol.quote(assetType, sym);
  const diskKey = quoteCacheKey(assetType, sym);
  const cached = peekJsonCache<QuotePayload>(diskKey, SYMBOL_JSON_TTL.quote);
  const seed =
    initial && initial.price > 0
      ? { quote: initial }
      : cached?.quote && cached.quote.price > 0
        ? cached
        : undefined;

  useEffect(() => {
    if (!enabled || seed) return;
    let cancelled = false;
    void readJsonCache<QuotePayload>(diskKey, SYMBOL_JSON_TTL.quote).then(
      (hit) => {
        if (cancelled || !hit?.quote || !(hit.quote.price > 0)) return;
        const cacheQuote = hit.quote;
        qc.setQueryData<QuotePayload>(key, (prev) =>
          prev?.quote && prev.quote.price > 0
            ? {
                quote:
                  mergeQuoteIntegrity(prev.quote, cacheQuote, "cache") ??
                  prev.quote,
              }
            : {
                quote:
                  mergeQuoteIntegrity(null, cacheQuote, "cache") ?? null,
              },
        );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [diskKey, enabled, key, qc, seed]);

  return useQuery({
    queryKey: key,
    enabled,
    refetchInterval: opts?.refetchInterval,
    staleTime: 30_000,
    initialData: seed,
    initialDataUpdatedAt: seed ? Date.now() : undefined,
    refetchOnMount: opts?.cacheOnlyMount || seed ? false : true,
    refetchOnWindowFocus: opts?.cacheOnlyMount ? false : undefined,
    queryFn: async () => {
      const data = await fetchJson<QuotePayload>(
        `/api/quotes?symbol=${encodeURIComponent(sym)}&assetType=${assetType}`,
      );
      if (data?.quote && data.quote.price > 0) {
        const prev = qc.getQueryData<QuotePayload>(key)?.quote ?? null;
        const merged = mergeQuoteIntegrity(prev, data.quote, "rest");
        const next =
          merged ? { quote: merged } : data.quote ? { quote: data.quote } : data;
        void writeJsonCache(diskKey, next);
        return next;
      }
      return data;
    },
  });
}
