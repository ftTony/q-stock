"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useLocale } from "next-intl";
import { useQueries } from "@tanstack/react-query";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import {
  EMPTY_WATCHED,
  SEARCH_MARKETS,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";
import { useDeferredReady } from "@/hooks/use-deferred-ready";
import {
  useAddWatchlistItem,
  useRemoveWatchlistItem,
  useWatchlist,
} from "@/hooks/query/use-watchlist";
import { fetchJson } from "@/lib/query/fetch-json";
import {
  isLatinOnlyName,
  preferChineseNames,
  seededDisplayName,
} from "@/lib/market-names";
import type { AssetType } from "@/lib/types";

export type SearchMarketFilter = "all" | AssetType;

const FILTER_MARKETS: SearchMarketFilter[] = [
  "all",
  "stock",
  "hk",
  "cn",
  "crypto",
];

export function searchMarketFilters(): SearchMarketFilter[] {
  return FILTER_MARKETS;
}

function marketsForFilter(filter: SearchMarketFilter): AssetType[] {
  if (filter === "all") return SEARCH_MARKETS;
  return SEARCH_MARKETS.includes(filter) ? [filter] : SEARCH_MARKETS;
}

/** Shared query + watchlist toggle for palette / H5 sheet. */
export function useGlobalSymbolSearch(enabled: boolean) {
  const locale = useLocale();
  const { data: session } = useSession();
  const loginModal = useLoginModalOptional();
  const signedIn = Boolean(session?.user);
  const watchlistReady = useDeferredReady(2400, signedIn && enabled);
  const watchlistQuery = useWatchlist({
    enabled: signedIn && watchlistReady && enabled,
  });
  const addWatch = useAddWatchlistItem();
  const removeWatch = useRemoveWatchlistItem();

  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  const [market, setMarket] = useState<SearchMarketFilter>("all");
  const [watchPendingKey, setWatchPendingKey] = useState<string | null>(null);

  const trimmed = q.trim();
  const markets = marketsForFilter(market);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(trimmed), 220);
    return () => window.clearTimeout(id);
  }, [trimmed]);

  useEffect(() => {
    if (!enabled) {
      setQ("");
      setDebounced("");
      setActive(0);
      setMarket("all");
    }
  }, [enabled]);

  const queries = useQueries({
    queries: markets.map((assetType) => ({
      queryKey: ["search", "global", debounced, assetType, locale] as const,
      enabled: enabled && debounced.length > 0,
      staleTime: 30_000,
      queryFn: () =>
        fetchJson<{ results: SearchHit[] }>(
          `/api/search?q=${encodeURIComponent(debounced)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}`,
        ),
    })),
  });

  const results = useMemo(() => {
    const seen = new Set<string>();
    const out: SearchHit[] = [];
    for (const qy of queries) {
      for (const r of qy.data?.results ?? []) {
        const key = `${r.assetType}:${r.symbol}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const desc = (r.description ?? "").trim();
        const compact = desc.replace(/\s+/g, "").toUpperCase();
        const sym = r.symbol.trim().toUpperCase();
        const thin =
          !desc ||
          desc.toUpperCase() === sym ||
          compact === `${sym}(LONGBRIDGE)` ||
          compact === `${sym}(FUTU)` ||
          /\((Longbridge|Futu|HK|Binance|OKX)\)$/i.test(desc);
        const wantZh = preferChineseNames(locale);
        const seeded = seededDisplayName(r.symbol, r.assetType, locale);
        const useSeed =
          Boolean(seeded) &&
          ((wantZh && seeded && !isLatinOnlyName(seeded)) ||
            thin ||
            (wantZh && isLatinOnlyName(desc)));
        out.push(useSeed && seeded ? { ...r, description: seeded } : r);
        if (out.length >= 24) return out;
      }
    }
    return out;
  }, [queries, locale]);

  // Reset highlight only when the query/market changes — not when
  // `results` gets a new array identity from react-query rerenders
  // (that was resetting ↑↓ selection back to row 0).
  useEffect(() => {
    setActive(0);
  }, [debounced, market]);

  const awaitingDebounce = trimmed.length > 0 && trimmed !== debounced;
  const fetching = queries.some((qy) => qy.isFetching) && debounced.length > 0;
  const busy = awaitingDebounce || fetching;
  const showSkeleton = busy && results.length === 0;
  const refreshing = fetching && results.length > 0;

  const watchedKeys = useMemo(() => {
    if (!signedIn) return EMPTY_WATCHED;
    return new Set(
      (watchlistQuery.data?.items ?? []).map(
        (i) => `${i.assetType}:${i.symbol}`,
      ),
    );
  }, [signedIn, watchlistQuery.data]);

  async function toggleWatch(r: SearchHit) {
    if (!signedIn) {
      loginModal?.openLogin();
      return;
    }
    const key = `${r.assetType}:${r.symbol}`;
    if (watchPendingKey) return;
    setWatchPendingKey(key);
    try {
      if (watchedKeys.has(key)) {
        await removeWatch.mutateAsync({
          symbol: r.symbol,
          assetType: r.assetType,
        });
      } else {
        await addWatch.mutateAsync({
          symbol: r.symbol,
          assetType: r.assetType,
        });
      }
    } catch {
      /* watchlist refetch surfaces errors */
    } finally {
      setWatchPendingKey(null);
    }
  }

  function cycleMarket(dir: 1 | -1) {
    const list = FILTER_MARKETS;
    const i = list.indexOf(market);
    const next = list[(i + dir + list.length) % list.length]!;
    setMarket(next);
  }

  return {
    q,
    setQ,
    trimmed,
    market,
    setMarket,
    cycleMarket,
    markets: FILTER_MARKETS,
    results,
    active,
    setActive,
    busy,
    showSkeleton,
    refreshing,
    watchedKeys,
    watchPendingKey,
    toggleWatch,
  };
}
