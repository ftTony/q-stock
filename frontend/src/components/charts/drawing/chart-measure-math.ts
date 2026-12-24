/**
 * Pure measure helpers (bar span, volume, label fragments).
 */

export type MeasureCandle = { timestamp: number; volume?: number };

/** Nearest candle index by absolute timestamp distance; -1 if empty/invalid. */
export function nearestCandleIndex(
  candles: MeasureCandle[],
  timestampMs: number,
): number {
  if (
    !candles.length ||
    typeof timestampMs !== "number" ||
    !Number.isFinite(timestampMs)
  ) {
    return -1;
  }
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < candles.length; i++) {
    const ts = candles[i]?.timestamp;
    if (typeof ts !== "number" || !Number.isFinite(ts)) continue;
    const d = Math.abs(ts - timestampMs);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

function rangeIndices(
  candles: MeasureCandle[],
  timeAMs?: number,
  timeBMs?: number,
): { lo: number; hi: number } | null {
  if (
    typeof timeAMs !== "number" ||
    typeof timeBMs !== "number" ||
    !Number.isFinite(timeAMs) ||
    !Number.isFinite(timeBMs)
  ) {
    return null;
  }
  const i0 = nearestCandleIndex(candles, timeAMs);
  const i1 = nearestCandleIndex(candles, timeBMs);
  if (i0 < 0 || i1 < 0) return null;
  return { lo: Math.min(i0, i1), hi: Math.max(i0, i1) };
}

/**
 * Inclusive bar count between two timestamps on loaded candles.
 * Returns null when either end cannot be mapped.
 */
export function computeInclusiveBarCount(
  candles: MeasureCandle[],
  timeAMs?: number,
  timeBMs?: number,
): number | null {
  const range = rangeIndices(candles, timeAMs, timeBMs);
  if (!range) return null;
  return Math.max(1, range.hi - range.lo + 1);
}

/** Sum volume across inclusive candle indices; null if unmapped. */
export function sumVolumeInRange(
  candles: MeasureCandle[],
  timeAMs?: number,
  timeBMs?: number,
): number | null {
  const range = rangeIndices(candles, timeAMs, timeBMs);
  if (!range) return null;
  let sum = 0;
  let any = false;
  for (let i = range.lo; i <= range.hi; i++) {
    const v = candles[i]?.volume;
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
      sum += v;
      any = true;
    }
  }
  return any ? sum : null;
}

/** Compact volume like TradingView (K / M / B). */
export function formatCompactVolume(volume: number): string {
  if (!Number.isFinite(volume) || volume < 0) return "";
  const abs = Math.abs(volume);
  if (abs >= 1e9) return `${(volume / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(volume / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(volume / 1e3).toFixed(2)}K`;
  return Number.isInteger(volume) ? String(volume) : volume.toFixed(2);
}
