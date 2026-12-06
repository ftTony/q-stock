import type { OhlcvBar } from "@/lib/types";

/**
 * Soft-refresh / poll returns a recent window. Keep older bars from load-more
 * so left-pan history is not wiped.
 */
export function mergeCandleBars(
  prev: OhlcvBar[] | undefined,
  next: OhlcvBar[],
  maxBars: number,
): OhlcvBar[] {
  if (!next.length) return prev?.length ? prev : next;
  if (!prev?.length) return next.length > maxBars ? next.slice(-maxBars) : next;

  const oldestNext = next[0]!.time;
  const byTime = new Map<number, OhlcvBar>();
  for (const b of prev) {
    if (b.time < oldestNext) byTime.set(b.time, b);
  }
  for (const b of next) byTime.set(b.time, b);
  const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
  if (merged.length <= maxBars) return merged;
  return merged.slice(merged.length - maxBars);
}
