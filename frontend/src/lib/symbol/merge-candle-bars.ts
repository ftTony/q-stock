import type { OhlcvBar } from "@/lib/types";
import {
  findCandleConflicts,
  sanitizeCandleSeries,
} from "@/lib/symbol/candle-integrity";

/**
 * Soft-refresh / poll returns a recent window. Keep older bars from load-more
 * so left-pan history is not wiped.
 */
export function mergeCandleBars(
  prev: OhlcvBar[] | undefined,
  next: OhlcvBar[],
  maxBars: number,
  opts?: {
    onConflict?: (conflict: ReturnType<typeof findCandleConflicts>[number]) => void;
  },
): OhlcvBar[] {
  const cleanPrev = prev ? sanitizeCandleSeries(prev) : [];
  const cleanNext = sanitizeCandleSeries(next);
  if (!cleanNext.length) return cleanPrev;
  if (!cleanPrev.length) {
    return cleanNext.length > maxBars
      ? cleanNext.slice(-maxBars)
      : cleanNext;
  }

  for (const conflict of findCandleConflicts(cleanPrev, cleanNext)) {
    opts?.onConflict?.(conflict);
  }

  const oldestNext = cleanNext[0]!.time;
  const byTime = new Map<number, OhlcvBar>();
  for (const b of cleanPrev) {
    if (b.time < oldestNext) byTime.set(b.time, b);
  }
  for (const b of cleanNext) byTime.set(b.time, b);
  const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
  if (merged.length <= maxBars) return merged;
  return merged.slice(merged.length - maxBars);
}
