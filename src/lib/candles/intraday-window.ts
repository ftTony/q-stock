import type { CandleResolution } from "@/lib/types";

/**
 * Default `[from, to]` lookback for intraday candle fetches.
 *
 * Must span a weekend: a 1–2 calendar-day window ending Sat/Sun (or Mon
 * before the open) starts after Friday's regular close, so brokers correctly
 * return zero regular-session 1m bars and the UI looks "broken".
 *
 * Still capped for the 1GB host — the API route truncates the series further.
 */
export function defaultIntradayFrom(
  resolution: CandleResolution,
  to: number,
): number {
  if (resolution === "T") return to - 4 * 24 * 3600;
  if (resolution === "1") return to - 5 * 24 * 3600;
  return to - 7 * 24 * 3600; // 5m
}
