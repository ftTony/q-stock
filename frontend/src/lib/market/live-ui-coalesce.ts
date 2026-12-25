/**
 * Shared floors for WS → UI coalesce on the symbol workbench.
 * Keep quote / watchlist / depth in lockstep so DevTools Timer Fired cadence
 * stays predictable (~4–5 Hz) instead of fighting three different intervals.
 */

/** Min ms between React/cache flushes from live quote, watchlist, or depth WS. */
export const LIVE_UI_FLUSH_MIN_MS = 220;

export function documentIsVisible(): boolean {
  return typeof document === "undefined" || document.visibilityState === "visible";
}
