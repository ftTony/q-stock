"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  quotePollIntervalMs,
  useQuoteChannels,
} from "@/hooks/use-quote-socket";
import type { DepthBook, TradeTick } from "@/lib/market/book-types";
import { expectLiveDepthBook } from "@/lib/market/session";
import type {
  ServerMessage,
  StreamChannel,
} from "@/lib/market/stream/protocol";
import { LIVE_UI_FLUSH_MIN_MS } from "@/lib/market/live-ui-coalesce";
import type { AssetType } from "@/lib/types";
import {
  CLOSED_SESSION_GRACE_MS,
  type DepthEmptyReason,
  documentIsHidden,
  HIDDEN_POLL_MS,
  type LoadState,
  MAX_TICKS,
  mergeAppend,
  type PendingWs,
  pendingHasWork,
  PUSH_STALE_MS,
  REST_FALLBACK_MS,
  WS_SEED_GRACE_MS,
} from "@/components/symbol/hooks/use-rail-depth-helpers";

export type { DepthEmptyReason };

/**
 * Rail depth + time&sales.
 * Primary: quote-ws → preferred broker push (depth + trades channels).
 * Fallback: REST /api/market/depth|trades when push is unavailable or stale.
 * Off-hours: one snapshot_only REST (last-good cache); else closed_session empty.
 */
export function useRailDepth(
  mode: "book" | "ticks" | "split",
  symbol: string,
  assetType: AssetType,
) {
  const [book, setBook] = useState<DepthBook | null>(null);
  const [trades, setTrades] = useState<TradeTick[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const [emptyReason, setEmptyReason] = useState<DepthEmptyReason | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  /** True when REST returned cache-stale (closing snapshot). */
  const [stale, setStale] = useState(false);
  const gotWsRef = useRef(false);
  const lastWsBookAtRef = useRef(0);

  const pendingRef = useRef<PendingWs>({});
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFlushAtRef = useRef(0);
  const flushScheduledRef = useRef(false);

  const cancelFlush = useCallback(() => {
    if (flushTimerRef.current != null) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    flushScheduledRef.current = false;
  }, []);

  const flushPending = useCallback(() => {
    flushScheduledRef.current = false;
    flushTimerRef.current = null;
    rafRef.current = null;
    lastFlushAtRef.current = performance.now();

    const pending = pendingRef.current;
    pendingRef.current = {};
    if (
      pending.book === undefined &&
      pending.tradesReplace === undefined &&
      !pending.tradesAppend?.length &&
      !pending.clearStatus
    ) {
      return;
    }

    startTransition(() => {
      if (pending.book !== undefined) setBook(pending.book);
      if (pending.tradesReplace !== undefined) {
        setTrades(pending.tradesReplace.slice(0, MAX_TICKS));
      } else if (pending.tradesAppend?.length) {
        const batch = pending.tradesAppend;
        setTrades((prev) => mergeAppend(prev, batch));
      }
      if (pending.clearStatus) {
        setUnavailable(false);
        setLocked(false);
        setLoading(false);
        setEmptyReason(null);
      }
    });
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushScheduledRef.current) return;
    // Hidden tab: keep pending; visibility listener flushes once on show.
    if (documentIsHidden()) return;
    flushScheduledRef.current = true;
    const wait = Math.max(
      0,
      LIVE_UI_FLUSH_MIN_MS - (performance.now() - lastFlushAtRef.current),
    );
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        flushPending();
      });
    }, wait);
  }, [flushPending]);

  useEffect(() => {
    const onVis = () => {
      if (documentIsHidden()) {
        cancelFlush();
        return;
      }
      if (pendingHasWork(pendingRef.current)) scheduleFlush();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      cancelFlush();
    };
  }, [cancelFlush, scheduleFlush]);

  const wantBook = mode === "book" || mode === "split";
  const wantTicks = mode === "ticks" || mode === "split";
  const equity = assetType !== "crypto";

  const channels = useMemo((): StreamChannel[] => {
    if (!equity) return [];
    const out: StreamChannel[] = [];
    const sym = symbol.trim().toUpperCase();
    if (wantBook) out.push({ type: "depth", assetType, symbol: sym });
    if (wantTicks) out.push({ type: "trades", assetType, symbol: sym });
    return out;
  }, [equity, wantBook, wantTicks, assetType, symbol]);

  const onMessage = useCallback(
    (msg: ServerMessage) => {
      const sym = symbol.trim().toUpperCase();
      if (msg.op === "depth") {
        if (msg.symbol.toUpperCase() !== sym || msg.assetType !== assetType) {
          return;
        }
        gotWsRef.current = true;
        lastWsBookAtRef.current = Date.now();
        pendingRef.current.book = msg.book;
        pendingRef.current.clearStatus = true;
        scheduleFlush();
        return;
      }
      if (msg.op === "trades") {
        if (msg.symbol.toUpperCase() !== sym || msg.assetType !== assetType) {
          return;
        }
        gotWsRef.current = true;
        if (msg.mode === "append") {
          const prev = pendingRef.current.tradesAppend ?? [];
          pendingRef.current.tradesAppend = [...prev, ...msg.trades];
          pendingRef.current.tradesReplace = undefined;
        } else {
          pendingRef.current.tradesReplace = msg.trades.slice(0, MAX_TICKS);
          pendingRef.current.tradesAppend = undefined;
        }
        pendingRef.current.clearStatus = true;
        scheduleFlush();
      }
    },
    [symbol, assetType, scheduleFlush],
  );

  const { enabled, connected, degraded, push } = useQuoteChannels(
    channels,
    onMessage,
  );

  /** Shared broker push is available; depth still falls back to REST if stale. */
  const pushLive = enabled && connected && push && !degraded;

  useEffect(() => {
    gotWsRef.current = false;
    lastWsBookAtRef.current = 0;
    pendingRef.current = {};
    cancelFlush();
    setBook(null);
    setTrades([]);
    setUnavailable(false);
    setLocked(false);
    setEmptyReason(null);
    setStale(false);
    setLoading(true);
  }, [mode, symbol, assetType, cancelFlush]);

  useEffect(() => () => cancelFlush(), [cancelFlush]);

  useEffect(() => {
    if (!equity) {
      setUnavailable(true);
      setEmptyReason("empty_book");
      setLoading(false);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopPoll = false;

    function clearTimer() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function isStaleSource(data: { source?: string }) {
      return data.source === "cache-stale";
    }

    async function loadBook(snapshotOnly: boolean): Promise<LoadState> {
      const q = new URLSearchParams({
        symbol,
        assetType,
      });
      if (snapshotOnly) q.set("snapshot_only", "1");
      const res = await fetch(`/api/market/depth?${q}`);
      const data = await res.json();
      if (data.code === "ADVANCED_QUOTES_REQUIRED" || res.status === 403) {
        setBook(null);
        return "locked";
      }
      if (
        data.unavailable ||
        data.reason === "empty_book" ||
        (!data.bids?.length && !data.asks?.length)
      ) {
        setBook(null);
        return "empty";
      }
      setBook({ bids: data.bids ?? [], asks: data.asks ?? [] });
      if (isStaleSource(data)) setStale(true);
      return "ok";
    }

    async function loadTicks(snapshotOnly: boolean): Promise<LoadState> {
      const q = new URLSearchParams({
        symbol,
        assetType,
      });
      if (snapshotOnly) q.set("snapshot_only", "1");
      const res = await fetch(`/api/market/trades?${q}`);
      const data = await res.json();
      if (data.code === "ADVANCED_QUOTES_REQUIRED" || res.status === 403) {
        setTrades([]);
        return "locked";
      }
      if (
        data.unavailable ||
        data.reason === "empty_book" ||
        !data.trades?.length
      ) {
        setTrades([]);
        return "empty";
      }
      setTrades((data.trades as TradeTick[]).slice(0, MAX_TICKS));
      if (isStaleSource(data)) setStale(true);
      return "ok";
    }

    async function load() {
      const expectLive = expectLiveDepthBook(assetType);
      /**
       * Off continuous auction: one snapshot_only REST (no broker Connect).
       * Keep WS-seeded book/tape if push already arrived; else show snapshot
       * or closed_session empty.
       */
      if (!expectLive) {
        if (cancelled) return;
        if (gotWsRef.current) {
          setLoading(false);
          setEmptyReason(null);
          setUnavailable(false);
          setLocked(false);
          stopPoll = true;
          return;
        }
        try {
          const [bookState, tickState] = await Promise.all([
            wantBook ? loadBook(true) : Promise.resolve("ok" as const),
            wantTicks ? loadTicks(true) : Promise.resolve("ok" as const),
          ]);
          if (cancelled) return;
          const isLocked = bookState === "locked" || tickState === "locked";
          setLocked(isLocked);
          const anySnap =
            (wantBook && bookState === "ok") ||
            (wantTicks && tickState === "ok");
          if (isLocked) {
            setEmptyReason(null);
            setUnavailable(mode !== "split");
            setStale(false);
          } else if (anySnap) {
            setEmptyReason(null);
            setUnavailable(false);
          } else {
            setEmptyReason("closed_session");
            setUnavailable(mode !== "split");
            setStale(false);
          }
        } catch {
          if (!cancelled) {
            setBook(null);
            setTrades([]);
            setEmptyReason("closed_session");
            setUnavailable(mode !== "split");
            setStale(false);
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
        stopPoll = true;
        return;
      }

      const depthPushFresh =
        pushLive &&
        gotWsRef.current &&
        Date.now() - lastWsBookAtRef.current < PUSH_STALE_MS;
      if (wantBook && depthPushFresh) {
        setLoading(false);
      } else {
        try {
          const [bookState, tickState] = await Promise.all([
            wantBook ? loadBook(false) : Promise.resolve("ok" as const),
            wantTicks ? loadTicks(false) : Promise.resolve("ok" as const),
          ]);
          if (cancelled) return;
          const isLocked = bookState === "locked" || tickState === "locked";
          if (isLocked) stopPoll = true;
          setLocked(isLocked);

          const failed =
            (wantBook && bookState !== "ok") ||
            (wantTicks && tickState !== "ok");

          if (isLocked) {
            setEmptyReason(null);
            setStale(false);
          } else if (failed) {
            setEmptyReason("empty_book");
          } else {
            setEmptyReason(null);
          }

          setUnavailable(failed && mode !== "split");
          if (mode === "split") setUnavailable(false);
        } catch {
          if (!cancelled) {
            setUnavailable(true);
            setEmptyReason("empty_book");
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      }

      if (cancelled || stopPoll) return;
      let wait =
        !enabled || (wantBook && !depthPushFresh)
          ? REST_FALLBACK_MS
          : quotePollIntervalMs({
              enabled,
              connected,
              degraded,
              push,
            });
      if (documentIsHidden()) wait = Math.max(wait, HIDDEN_POLL_MS);
      timer = setTimeout(() => void load(), wait);
    }

    function onVisibility() {
      if (cancelled || stopPoll) return;
      if (documentIsHidden()) return;
      // Wake sooner when returning to the foreground.
      clearTimer();
      void load();
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }

    if (pushLive) {
      // In-session: short grace for first push. Off-hours: longer so closed tip
      // does not land while funds/chips skeletons are still resolving.
      const grace = expectLiveDepthBook(assetType)
        ? WS_SEED_GRACE_MS
        : CLOSED_SESSION_GRACE_MS;
      timer = setTimeout(() => {
        if (cancelled) return;
        void load();
      }, grace);
    } else if (!expectLiveDepthBook(assetType)) {
      // No push yet — keep skeleton until siblings usually settle, then closed tip.
      timer = setTimeout(() => {
        if (cancelled) return;
        void load();
      }, CLOSED_SESSION_GRACE_MS);
    } else {
      void load();
    }

    return () => {
      cancelled = true;
      clearTimer();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, [
    mode,
    symbol,
    assetType,
    equity,
    wantBook,
    wantTicks,
    pushLive,
    enabled,
    connected,
    degraded,
    push,
  ]);

  return { book, trades, unavailable, locked, emptyReason, loading, stale };
}
