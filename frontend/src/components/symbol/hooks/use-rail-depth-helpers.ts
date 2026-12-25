import type { DepthBook, TradeTick } from "@/lib/market/book-types";
import { documentIsVisible } from "@/lib/market/live-ui-coalesce";

export const REST_FALLBACK_MS = 4_000;
/** Background tab: do not hammer depth/trades REST every few seconds. */
export const HIDDEN_POLL_MS = 60_000;
export const MAX_TICKS = 80;
/** Wait briefly for preferred broker push before REST fallback. */
export const WS_SEED_GRACE_MS = 2_500;
/**
 * Off-hours closed tip: stay on skeleton a bit longer so sibling Market panels
 * (funds / chips) can finish first paint — avoids「盘口已空态 + 上方还在骨架」.
 */
export const CLOSED_SESSION_GRACE_MS = 4_500;
/** Fall back to REST if the depth channel stops producing updates. */
export const PUSH_STALE_MS = 15_000;

export function documentIsHidden() {
  return !documentIsVisible();
}

/** Why the rail shows an empty book/tape (maps to i18n; never broker stack text). */
export type DepthEmptyReason = "closed_session" | "empty_book";

export type LoadState = "ok" | "empty" | "locked";

export type PendingWs = {
  book?: DepthBook;
  /** Full replace (hub snapshot / REST-shaped). */
  tradesReplace?: TradeTick[];
  /** Incremental ticks since last flush. */
  tradesAppend?: TradeTick[];
  clearStatus?: boolean;
};

function tickKey(t: TradeTick) {
  return `${t.time}-${t.price}-${t.volume}-${t.direction}`;
}

export function mergeAppend(prev: TradeTick[], batch: TradeTick[]): TradeTick[] {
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

export function pendingHasWork(pending: PendingWs) {
  return (
    pending.book !== undefined ||
    pending.tradesReplace !== undefined ||
    Boolean(pending.tradesAppend?.length) ||
    Boolean(pending.clearStatus)
  );
}
