/** Resolve a chart drag (ms) onto loaded bars (time in seconds). */

export type RegionBar = { time: number; close?: number };

export type ChartRegion = {
  fromMs: number;
  toMs: number;
  barCount: number;
};

/**
 * Map a time window onto bars. Empty / invalid / no-overlap → null.
 * Inverted ranges are normalized. fromMs/toMs on success snap to first/last
 * matched bar timestamps (ms).
 */
export function resolveChartRegion(opts: {
  bars: RegionBar[];
  fromMs: number;
  toMs: number;
}): ChartRegion | null {
  const { bars } = opts;
  if (!bars.length) return null;
  if (!Number.isFinite(opts.fromMs) || !Number.isFinite(opts.toMs)) return null;

  const lo = Math.min(opts.fromMs, opts.toMs);
  const hi = Math.max(opts.fromMs, opts.toMs);
  const matched = bars.filter((b) => {
    const ms = b.time * 1000;
    return ms >= lo && ms <= hi;
  });
  if (!matched.length) return null;

  const first = matched[0]!;
  const last = matched[matched.length - 1]!;
  return {
    fromMs: first.time * 1000,
    toMs: last.time * 1000,
    barCount: matched.length,
  };
}

/** Filter bars to inclusive ms window (seconds on bars). */
export function sliceBarsByRegionMs<T extends RegionBar>(
  bars: T[],
  fromMs: number,
  toMs: number,
): T[] {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return [];
  const lo = Math.min(fromMs, toMs);
  const hi = Math.max(fromMs, toMs);
  return bars.filter((b) => {
    const ms = b.time * 1000;
    return ms >= lo && ms <= hi;
  });
}
