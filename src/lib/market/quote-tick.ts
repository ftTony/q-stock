/**
 * Equality guard for live quote snapshots.
 *
 * WebSocket feeds repeat identical ticks often (heartbeats, re-broadcasts,
 * multiple subscribers). Writing each one to the React Query cache allocates a
 * new object and re-renders every consumer. Skipping the write when nothing
 * observable changed keeps high-frequency quotes off the render hot path.
 *
 * Shared by the single-symbol page and the watchlist merge so both apply the
 * same rule — one place to extend when a new display field is added.
 */
import type { ExtendedSessionQuote, Quote } from "@/lib/types";

/**
 * Extended-hours snapshots update independently of the regular session, so a
 * tick with an unchanged main price can still carry a new pre/post price.
 */
function sameSession(
  a: ExtendedSessionQuote | undefined,
  b: ExtendedSessionQuote | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.price === b.price &&
    a.change === b.change &&
    a.timestamp === b.timestamp
  );
}

/**
 * True when `incoming` carries no display-relevant change over `previous`.
 * Deliberately conservative: a missing/different field returns false so the
 * caller still merges the tick (a missed skip is harmless, a wrong skip is not).
 */
export function quoteTickEqual(
  previous: Quote | null | undefined,
  incoming: Quote,
): boolean {
  if (!previous) return false;
  return (
    previous.price === incoming.price &&
    previous.change === incoming.change &&
    previous.percentChange === incoming.percentChange &&
    previous.high === incoming.high &&
    previous.low === incoming.low &&
    previous.volume === incoming.volume &&
    previous.turnover === incoming.turnover &&
    previous.bid === incoming.bid &&
    previous.ask === incoming.ask &&
    previous.timestamp === incoming.timestamp &&
    previous.activeSession === incoming.activeSession &&
    sameSession(previous.preMarket, incoming.preMarket) &&
    sameSession(previous.postMarket, incoming.postMarket) &&
    sameSession(previous.overnight, incoming.overnight) &&
    sameSession(previous.regularSession, incoming.regularSession)
  );
}
