/**
 * Anchored VWAP overlay — one click anchor, curve to latest bar.
 */

import { appendDrawingHitPads } from "@/components/charts/drawing/chart-drawing-hit-targets";
import type { Coord } from "@/components/charts/drawing/chart-shape-overlays";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();
const MAX_POINTS = 2000;

export type AvwapBar = {
  timestamp: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type AvwapPoint = { timestamp: number; value: number };

/** Cumulative typical-price VWAP from first bar with timestamp >= fromTs. */
export function computeAnchoredVwapSeries(
  bars: AvwapBar[],
  fromTs: number,
  maxPoints = MAX_POINTS,
): AvwapPoint[] {
  if (!bars.length || !Number.isFinite(fromTs)) return [];
  let start = bars.findIndex((b) => b.timestamp >= fromTs);
  if (start < 0) start = bars.length - 1;
  let sumPV = 0;
  let sumV = 0;
  const raw: AvwapPoint[] = [];
  for (let i = start; i < bars.length; i++) {
    const b = bars[i]!;
    const typical = (b.high + b.low + b.close) / 3;
    const vol =
      typeof b.volume === "number" && Number.isFinite(b.volume) && b.volume > 0
        ? b.volume
        : 1;
    sumPV += typical * vol;
    sumV += vol;
    if (sumV > 0) {
      raw.push({ timestamp: b.timestamp, value: sumPV / sumV });
    }
  }
  if (raw.length <= maxPoints) return raw;
  const step = Math.ceil(raw.length / maxPoints);
  const out: AvwapPoint[] = [];
  for (let i = 0; i < raw.length; i += step) out.push(raw[i]!);
  const last = raw[raw.length - 1]!;
  if (out[out.length - 1]?.timestamp !== last.timestamp) out.push(last);
  return out;
}

type AxisLike = { convertToPixel: (v: number) => number };

export function buildAnchoredVwapFigures(opts: {
  coordinates: Coord[];
  overlayPoints: Array<{ value?: number; timestamp?: number }>;
  bars: AvwapBar[];
  xAxis?: AxisLike | null;
  yAxis?: AxisLike | null;
  dataIndexByTimestamp?: (ts: number) => number;
}): Array<{ type: string; attrs: unknown; styles?: Record<string, unknown> }> {
  const { coordinates, overlayPoints, bars, xAxis, yAxis } = opts;
  const figs: Array<{
    type: string;
    attrs: unknown;
    styles?: Record<string, unknown>;
  }> = [];
  if (coordinates[0]) {
    figs.push({
      type: "circle",
      attrs: {
        ...coordinates[0],
        r: 3.5,
      },
      styles: { style: "fill" as const },
    });
  }
  const anchorTs = overlayPoints[0]?.timestamp;
  if (
    typeof anchorTs !== "number" ||
    !Number.isFinite(anchorTs) ||
    !xAxis ||
    !yAxis ||
    !bars.length
  ) {
    return figs;
  }
  const series = computeAnchoredVwapSeries(bars, anchorTs);
  if (series.length < 2) return figs;
  const indexOf = opts.dataIndexByTimestamp;
  const lineCoords: Coord[] = [];
  for (const p of series) {
    const idx = indexOf
      ? indexOf(p.timestamp)
      : bars.findIndex((b) => b.timestamp === p.timestamp);
    if (idx < 0) continue;
    lineCoords.push({
      x: xAxis.convertToPixel(idx),
      y: yAxis.convertToPixel(p.value),
    });
  }
  if (lineCoords.length >= 2) {
    figs.push({
      type: "line",
      attrs: { coordinates: lineCoords },
      styles: { size: 1.5 },
    });
  }
  // Sparse pads along the curve (full sampling would be thousands of figures).
  if (lineCoords.length >= 2) {
    const step = Math.max(1, Math.ceil(lineCoords.length / 48));
    const sparse = lineCoords.filter((_, i) => i % step === 0);
    const last = lineCoords[lineCoords.length - 1]!;
    if (sparse[sparse.length - 1] !== last) sparse.push(last);
    return appendDrawingHitPads(figs, sparse);
  }
  return appendDrawingHitPads(figs, coordinates);
}

/** Register anchored VWAP overlay (re-register so hit-pad fixes apply). */
export function ensureAvwapOverlay(registerOverlay: RegisterOverlay) {
  registered.add("anchoredVwap");
  registerOverlay({
    name: "anchoredVwap",
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    totalStep: 2,
    createPointFigures: ({
      coordinates,
      overlay,
      chart,
      xAxis,
      yAxis,
    }: {
      coordinates: Coord[];
      overlay: { points: Array<{ value?: number; timestamp?: number }> };
      chart: {
        getDataList: () => AvwapBar[];
      };
      xAxis?: AxisLike | null;
      yAxis?: AxisLike | null;
    }) => {
      const bars = chart.getDataList?.() ?? [];
      const byTs = new Map<number, number>();
      bars.forEach((b, i) => byTs.set(b.timestamp, i));
      return buildAnchoredVwapFigures({
        coordinates,
        overlayPoints: overlay.points ?? [],
        bars,
        xAxis,
        yAxis,
        dataIndexByTimestamp: (ts) => byTs.get(ts) ?? -1,
      });
    },
  });
}
