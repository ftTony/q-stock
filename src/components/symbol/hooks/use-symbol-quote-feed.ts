"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";
import {
  quotePollIntervalMs,
  useQuoteChannels,
} from "@/hooks/use-quote-socket";
import { quoteTickEqual } from "@/lib/market/quote-tick";
import { getVenueSessionStatus } from "@/lib/market/session";
import { queryKeys } from "@/lib/query/keys";
import { useSymbolQuoteFeedStore } from "@/stores/symbol-quote-feed-store";
import type { ServerMessage } from "@/lib/market/stream/protocol";
import type { AssetType, Quote } from "@/lib/types";
import { mergeQuoteIntegrity } from "@/lib/market/quote-integrity";

/** Weekend/after-hours poll: prices are frozen, so refresh sparingly. */
const CLOSED_MARKET_POLL_MS = 5 * 60_000;

/**
 * Owns the single-symbol live quote pipeline: WS → RAF-coalesced cache writes
 * + REST poll cadence. Mount once via {@link SymbolQuoteFeedHost} so the
 * workbench shell does not subscribe to tick updates.
 */
export function useSymbolQuoteFeed(
  symbol: string,
  assetType: AssetType,
  initialQuote: Quote | null = null,
) {
  const qc = useQueryClient();
  const sym = symbol.toUpperCase().trim();
  const quoteKey = queryKeys.symbol.quote(assetType, sym);
  const setFromWs = useSymbolQuoteFeedStore((s) => s.setFromWs);
  const resetFeed = useSymbolQuoteFeedStore((s) => s.reset);
  const setValidQuote = useSymbolQuoteFeedStore((s) => s.setValidQuote);
  const refreshFreshness = useSymbolQuoteFeedStore((s) => s.refreshFreshness);
  const setOffline = useSymbolQuoteFeedStore((s) => s.setOffline);

  const pendingQuoteRef = useRef<Quote | null>(null);
  const quoteRafRef = useRef<number | null>(null);
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastQuoteFlushRef = useRef(0);

  useEffect(
    () => () => {
      if (quoteRafRef.current != null) cancelAnimationFrame(quoteRafRef.current);
      if (quoteTimerRef.current != null) clearTimeout(quoteTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    pendingQuoteRef.current = null;
    if (quoteRafRef.current != null) {
      cancelAnimationFrame(quoteRafRef.current);
      quoteRafRef.current = null;
    }
    if (quoteTimerRef.current != null) {
      clearTimeout(quoteTimerRef.current);
      quoteTimerRef.current = null;
    }
    resetFeed();
  }, [symbol, assetType, resetFeed]);

  const flushQuote = useCallback(() => {
    quoteRafRef.current = null;
    quoteTimerRef.current = null;
    const incoming = pendingQuoteRef.current;
    pendingQuoteRef.current = null;
    if (!incoming) return;
    lastQuoteFlushRef.current = performance.now();
    setValidQuote({
      timestamp: incoming.timestamp,
      receivedAt: Date.now(),
      source: "ws",
    });
    qc.setQueryData(
      quoteKey,
      (prev: { quote?: Quote | null } | undefined) => {
        const previous = prev?.quote;
        const merged = mergeQuoteIntegrity(previous ?? null, incoming, "ws");
        if (!merged) return prev;
        if (quoteTickEqual(previous, merged)) return prev;
        return {
          quote: {
            ...merged,
            ...(incoming.name?.trim() || previous?.name
              ? { name: incoming.name?.trim() || previous?.name }
              : {}),
            ...(incoming.nameZh?.trim() || previous?.nameZh
              ? { nameZh: incoming.nameZh?.trim() || previous?.nameZh }
              : {}),
            ...(incoming.nameEn?.trim() || previous?.nameEn
              ? { nameEn: incoming.nameEn?.trim() || previous?.nameEn }
              : {}),
            ...(incoming.preMarket || previous?.preMarket
              ? { preMarket: incoming.preMarket ?? previous?.preMarket }
              : {}),
            ...(incoming.postMarket || previous?.postMarket
              ? { postMarket: incoming.postMarket ?? previous?.postMarket }
              : {}),
            ...(incoming.overnight || previous?.overnight
              ? { overnight: incoming.overnight ?? previous?.overnight }
              : {}),
            ...(incoming.regularSession || previous?.regularSession
              ? {
                  regularSession:
                    incoming.regularSession ?? previous?.regularSession,
                }
              : {}),
            ...(incoming.activeSession
              ? { activeSession: incoming.activeSession }
              : previous?.activeSession
                ? { activeSession: previous.activeSession }
                : {}),
          },
        };
      },
    );
  }, [qc, quoteKey, setValidQuote]);

  const scheduleQuoteFlush = useCallback(() => {
    if (quoteRafRef.current != null || quoteTimerRef.current != null) return;
    const wait = Math.max(
      0,
      100 - (performance.now() - lastQuoteFlushRef.current),
    );
    quoteTimerRef.current = setTimeout(() => {
      quoteTimerRef.current = null;
      quoteRafRef.current = requestAnimationFrame(flushQuote);
    }, wait);
  }, [flushQuote]);

  const onWsMessage = useCallback(
    (msg: ServerMessage) => {
      let hit: Quote | undefined;
      if (msg.op === "quote") {
        hit = msg.quote;
      } else if (msg.op === "snapshot" && msg.quotes?.length) {
        hit = msg.quotes.find((q) => q.price > 0);
      }
      if (
        !hit ||
        hit.price <= 0 ||
        hit.symbol.toUpperCase() !== sym ||
        hit.assetType !== assetType
      ) {
        return;
      }
      pendingQuoteRef.current = hit;
      scheduleQuoteFlush();
    },
    [sym, assetType, scheduleQuoteFlush],
  );

  const {
    enabled: wsEnabled,
    connected: wsConnected,
    degraded: wsDegraded,
    push: wsPush,
  } = useQuoteChannels([{ type: "symbol", assetType, symbol: sym }], onWsMessage);

  useEffect(() => {
    setFromWs({
      enabled: wsEnabled,
      connected: wsConnected,
      degraded: wsDegraded,
      push: wsPush,
    });
  }, [wsEnabled, wsConnected, wsDegraded, wsPush, setFromWs]);

  // Poll cadence lives only here — leaf `useLiveSymbolQuote` subscribers share
  // the cache without each scheduling their own interval.
  const quoteQuery = useSymbolQuote(sym, assetType, {
    initialQuote,
    refetchInterval: (query) => {
      const q = query.state.data?.quote;
      const hasPrice = q != null && q.price > 0;
      const status = getVenueSessionStatus(assetType);
      if (status.kind === "closed" || status.kind === "early_close") {
        return CLOSED_MARKET_POLL_MS;
      }
      if (
        status.kind === "open" &&
        (status.phase === "pre" || status.phase === "post")
      ) {
        return 15_000;
      }
      if (!hasPrice) return 30_000;
      return quotePollIntervalMs({
        enabled: wsEnabled,
        connected: wsConnected,
        degraded: wsDegraded,
        push: wsPush,
      });
    },
  });

  useEffect(() => {
    if (
      quoteQuery.isFetchedAfterMount &&
      quoteQuery.data?.quote &&
      quoteQuery.data.quote.price > 0
    ) {
      setValidQuote({
        timestamp: quoteQuery.data.quote.timestamp,
        receivedAt: quoteQuery.dataUpdatedAt || Date.now(),
        source: "rest",
      });
    }
  }, [
    quoteQuery.isFetchedAfterMount,
    quoteQuery.data?.quote,
    quoteQuery.dataUpdatedAt,
    setValidQuote,
  ]);

  useEffect(() => {
    const syncOnline = () => setOffline(navigator.onLine === false);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    const timer = window.setInterval(refreshFreshness, 15_000);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      window.clearInterval(timer);
    };
  }, [refreshFreshness, setOffline]);
}
