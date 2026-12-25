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
import {
  documentIsVisible,
  LIVE_UI_FLUSH_MIN_MS,
} from "@/lib/market/live-ui-coalesce";
import type { AssetType } from "@/lib/types";

const REST_FALLBACK_MS = 4_000;
/** Background tab: do not hammer depth/trades REST every few seconds. */
const HIDDEN_POLL_MS = 60_000;
const MAX_TICKS = 80;
/** Wait briefly for preferred broker push before REST fallback. */
const WS_SEED_GRACE_MS = 2_500;
/**
 * Off-hours closed tip: stay on skeleton a bit longer so sibling Market panels
 * (funds / chips) can finish first paint — avoids「盘口已空态 + 上方还在骨架」.
 */
const CLOSED_SESSION_GRACE_MS = 4_500;
/** Fall back to REST if the depth channel stops producing updates. */
const PUSH_STALE_MS = 15_000;

function documentIsHidden() {
  return !documentIsVisible();
}

/** Why the rail shows an empty book/tape (maps to i18n; never broker stack text). */
export type DepthEmptyReason = "closed_session" | "empty_book";

function tickKey(t: TradeTick) {
  return `${t.time}-${t.price}-${t.volume}-${t.direction}`;
}

function mergeAppend(prev: TradeTick[], batch: TradeTick[]): TradeTick[] {
  const seen = new Set(prev.map(tickKey));
  const fresh: TradeTick[] = [];
  for (const t of batch) {
    const k = tickKey(t);
    if (seen.has(k)) continue;
    seen.add(k);
    fresh.push(t);
  }
  if (!fresh.length) return prev;
  // Push batches arrive newest-last or newest-first; keep newest first in UI.
  return [...fresh.reverse(), ...prev].slice(0, MAX_TICKS);
}

type PendingWs = {
  book?: DepthBook;
  /** Full replace (hub snapshot / REST-shaped). */
  tradesReplace?: TradeTick[];
  /** Incremental ticks since last flush. */
  tradesAppend?: TradeTick[];
  clearStatus?: boolean;
};

function pendingHasWork(pending: PendingWs) {
  return (
    pending.book !== undefined ||
    pending.tradesReplace !== undefined ||
    Boolean(pending.tradesAppend?.length) ||
    Boolean(pending.clearStatus)
  );
}

type LoadState = "ok" | "empty" | "locked";

/**
 * Rail depth + time&sales.
 * Primary: quote-ws → preferred broker push (depth + trades channels).
 * Fallback: REST /api/market/depth|trades when push is unavailable or stale.
 * Off-hours: skip REST (closed_session empty); WS still subscribed if push recovers.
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

    async function loadBook(): Promise<LoadState> {
      const res = await fetch(
        `/api/market/depth?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
      );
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
      return "ok";
    }

    async function loadTicks(): Promise<LoadState> {
      const res = await fetch(
        `/api/market/trades?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
      );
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
      return "ok";
    }

    async function load() {
      const expectLive = expectLiveDepthBook(assetType);
      /**
       * Off continuous auction: skip REST (avoids long Connect timeouts) but
       * do not flash closed-session copy if WS already seeded the book/tape.
       * Caller waits WS_SEED_GRACE before the first load when push is live.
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
        setBook(null);
        setTrades([]);
        setLocked(false);
        setEmptyReason("closed_session");
        setUnavailable(mode !== "split");
        setLoading(false);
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
            wantBook ? loadBook() : Promise.resolve("ok" as const),
            wantTicks ? loadTicks() : Promise.resolve("ok" as const),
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

  return { book, trades, unavailable, locked, emptyReason, loading };
}
