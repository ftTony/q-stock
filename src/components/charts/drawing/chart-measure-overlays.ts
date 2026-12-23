/**
 * Date+price range + TradingView-style measure ruler overlays.
 */

import { ensureAvwapOverlay } from "@/components/charts/drawing/chart-avwap-overlay";
import {
  computeInclusiveBarCount,
  formatCompactVolume,
  sumVolumeInRange,
  type MeasureCandle,
} from "@/components/charts/drawing/chart-measure-math";
import { appendBoxHitPads } from "@/components/charts/drawing/chart-drawing-hit-targets";
import {
  buildRectFigures,
  type Coord,
} from "@/components/charts/drawing/chart-shape-overlays";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

export type MeasurePoint = { value?: number; timestamp?: number };

export type MeasureLabel = {
  text: string;
  up: boolean;
  priceDelta: number;
  pct: number;
  spanDays: number;
  barCount: number | null;
};

export type MeasureRulerLabel = MeasureLabel & {
  lines: string[];
  volumeSum: number | null;
};

type FigureItem = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
  ignoreEvent?: boolean;
};

function readUpDown(): { up: string; down: string } {
  if (typeof document === "undefined") {
    return { up: "#e11d48", down: "#16a34a" };
  }
  const s = getComputedStyle(document.documentElement);
  return {
    up: s.getPropertyValue("--up").trim() || "#e11d48",
    down: s.getPropertyValue("--down").trim() || "#16a34a",
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(41,98,255,${alpha})`;
  const n = parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Soft light pill fill — mix tone toward white (TV-like measure badge). */
export function lightMeasurePillBackground(tone: string, whiteMix = 0.82): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(tone.trim());
  if (!m) return hexToRgba("#089981", 0.2);
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c: number) => Math.round(c + (255 - c) * whiteMix);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

/**
 * Measure badge: light pastel background + tone ink (not solid up/down block).
 * `tone` is theme up/down or style-bar color.
 */
export function measureLabelTextStylesFor(tone: string) {
  return {
    color: tone,
    size: 12,
    weight: "600" as const,
    family: "sans-serif",
    backgroundColor: lightMeasurePillBackground(tone),
    paddingLeft: 8,
    paddingRight: 8,
    paddingTop: 4,
    paddingBottom: 4,
    borderRadius: 4,
  };
}

/** Theme up/down as ink on a light pastel pill. */
export function measureLabelTextStyles(up: boolean) {
  const colors = readUpDown();
  return measureLabelTextStylesFor(up ? colors.up : colors.down);
}

export type MeasureOverlayStyles = {
  line?: { color?: string };
  rect?: { borderColor?: string; color?: string };
};

/** Style-bar color wins; otherwise theme up/down. */
export function resolveMeasureTone(
  up: boolean,
  styles?: MeasureOverlayStyles | null,
): string {
  const custom =
    (typeof styles?.line?.color === "string" && styles.line.color.trim()) ||
    (typeof styles?.rect?.borderColor === "string" &&
      styles.rect.borderColor.trim());
  if (custom) return custom;
  const colors = readUpDown();
  return up ? colors.up : colors.down;
}

/** Pure label math for the measure box / ruler. */
export function computeMeasureLabel(
  priceA: number,
  priceB: number,
  timeAMs?: number,
  timeBMs?: number,
  barCount?: number | null,
): MeasureLabel | null {
  if (!Number.isFinite(priceA) || !Number.isFinite(priceB)) return null;
  const priceDelta = priceB - priceA;
  const base = Math.abs(priceA) > 1e-12 ? priceA : priceB;
  const pct =
    Number.isFinite(base) && Math.abs(base) > 1e-12
      ? (priceDelta / base) * 100
      : 0;
  let spanDays = 0;
  if (
    typeof timeAMs === "number" &&
    typeof timeBMs === "number" &&
    Number.isFinite(timeAMs) &&
    Number.isFinite(timeBMs)
  ) {
    spanDays = Math.max(
      0,
      Math.round(Math.abs(timeBMs - timeAMs) / 86_400_000),
    );
  }
  const bars =
    typeof barCount === "number" && Number.isFinite(barCount) && barCount > 0
      ? Math.floor(barCount)
      : null;
  const up = priceDelta >= 0;
  const sign = up ? "+" : "";
  const span = spanDays > 0 ? ` · ${spanDays}d` : "";
  const barPart = bars != null ? ` · ${bars}b` : "";
  const text = `${sign}${priceDelta.toFixed(2)} (${sign}${pct.toFixed(2)}%)${span}${barPart}`;
  return { text, up, priceDelta, pct, spanDays, barCount: bars };
}

/**
 * TradingView-like measure badge:
 * line1 price / % ; line2 bars, days ; line3 Vol …
 */
export function computeMeasureRulerLabel(opts: {
  priceA: number;
  priceB: number;
  timeAMs?: number;
  timeBMs?: number;
  barCount?: number | null;
  volumeSum?: number | null;
}): MeasureRulerLabel | null {
  const base = computeMeasureLabel(
    opts.priceA,
    opts.priceB,
    opts.timeAMs,
    opts.timeBMs,
    opts.barCount,
  );
  if (!base) return null;
  const sign = base.up ? "+" : "";
  const line1 = `${sign}${base.priceDelta.toFixed(2)} (${sign}${base.pct.toFixed(2)}%)`;
  const parts: string[] = [];
  if (base.barCount != null) parts.push(`${base.barCount} bars`);
  if (base.spanDays > 0) parts.push(`${base.spanDays}d`);
  const line2 = parts.join(", ");
  const vol =
    typeof opts.volumeSum === "number" &&
    Number.isFinite(opts.volumeSum) &&
    opts.volumeSum >= 0
      ? opts.volumeSum
      : null;
  const line3 = vol != null ? `Vol ${formatCompactVolume(vol)}` : "";
  const lines = [line1, line2, line3].filter((l) => l.length > 0);
  return {
    ...base,
    volumeSum: vol,
    lines,
    text: lines.join("\n"),
  };
}

/** First-click anchor so the chart reacts before the second corner. */
function buildMeasureAnchorFigures(coord: Coord) {
  return [
    {
      type: "circle" as const,
      ignoreEvent: true,
      attrs: { x: coord.x, y: coord.y, r: 5 },
      styles: {
        style: "stroke_fill" as const,
        color: "#2962FF",
        borderColor: "#ffffff",
        borderSize: 1.5,
      },
    },
  ];
}

function resolveBarCount(
  candles: MeasureCandle[] | undefined,
  a?: MeasurePoint,
  b?: MeasurePoint,
): number | null {
  if (!candles?.length) return null;
  return computeInclusiveBarCount(candles, a?.timestamp, b?.timestamp);
}

/** Arrow shaft + filled head from `from` → `to`. */
function buildShaftArrow(
  from: Coord,
  to: Coord,
  color: string,
  head = 8,
): FigureItem[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return [];
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const half = 5;
  return [
    {
      type: "line",
      attrs: { coordinates: [from, to] },
      styles: { color, size: 1.5 },
    },
    {
      type: "polygon",
      attrs: {
        coordinates: [
          to,
          {
            x: to.x - ux * head + px * half,
            y: to.y - uy * head + py * half,
          },
          {
            x: to.x - ux * head - px * half,
            y: to.y - uy * head - py * half,
          },
        ],
      },
      styles: { style: "fill", color },
    },
  ];
}

/** Direction arrow (measure ruler): shaft + head along price axis at mid-x. */
function buildMeasureDirectionArrow(
  c0: Coord,
  c1: Coord,
  color: string,
): FigureItem[] {
  const midX = (c0.x + c1.x) / 2;
  return buildShaftArrow(
    { x: midX, y: c0.y },
    { x: midX, y: c1.y },
    color,
  );
}

/**
 * Date+price range crosshair (TV icon / draw style):
 * soft blue box + H arrow (time) + V arrow (price) through center.
 */
function buildDatePriceRangeCrosshair(
  c0: Coord,
  c1: Coord,
  color: string,
): FigureItem[] {
  const left = Math.min(c0.x, c1.x);
  const right = Math.max(c0.x, c1.x);
  const top = Math.min(c0.y, c1.y);
  const bottom = Math.max(c0.y, c1.y);
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  // Arrow points toward drag direction on each axis (matches TV).
  const hFrom = c1.x >= c0.x ? { x: left, y: cy } : { x: right, y: cy };
  const hTo = c1.x >= c0.x ? { x: right, y: cy } : { x: left, y: cy };
  const vFrom = c1.y >= c0.y ? { x: cx, y: top } : { x: cx, y: bottom };
  const vTo = c1.y >= c0.y ? { x: cx, y: bottom } : { x: cx, y: top };
  return [
    ...buildShaftArrow(hFrom, hTo, color),
    ...buildShaftArrow(vFrom, vTo, color),
  ];
}

const DATE_PRICE_RANGE_COLOR = "#2962FF";

/** Soft-fill rect + crosshair arrows + center measure label. */
export function buildDatePriceRangeFigures(opts: {
  coordinates: Coord[];
  points: MeasurePoint[];
  candles?: MeasureCandle[];
  styles?: MeasureOverlayStyles | null;
}): FigureItem[] {
  const { coordinates, points, candles, styles } = opts;
  if (coordinates.length < 1) return [];
  if (coordinates.length < 2) {
    return buildMeasureAnchorFigures(coordinates[0]!);
  }
  const c0 = coordinates[0]!;
  const c1 = coordinates[1]!;
  const tone =
    (typeof styles?.line?.color === "string" && styles.line.color.trim()) ||
    (typeof styles?.rect?.borderColor === "string" &&
      styles.rect.borderColor.trim()) ||
    DATE_PRICE_RANGE_COLOR;

  const figs: FigureItem[] = [
    ...buildRectFigures(coordinates, { color: tone, fillAlpha: 0.14 }),
    ...buildDatePriceRangeCrosshair(c0, c1, tone),
  ];
  const a = points[0];
  const b = points[1];
  const label = computeMeasureLabel(
    Number(a?.value),
    Number(b?.value),
    a?.timestamp,
    b?.timestamp,
    resolveBarCount(candles, a, b),
  );
  if (label) {
    const cx = (c0.x + c1.x) / 2;
    const cy = (c0.y + c1.y) / 2;
    figs.push({
      type: "text",
      ignoreEvent: true,
      attrs: {
        x: cx,
        y: cy,
        text: label.text,
        align: "center",
        baseline: "middle",
      },
      // Light pill still follows price up/down (not box tone).
      styles: measureLabelTextStyles(label.up),
    });
  }
  return appendBoxHitPads(figs, coordinates);
}

/**
 * TradingView-style measure ruler: tinted box + direction arrow + multiline badge.
 * Color: style-bar `line.color` when set; else theme up/down.
 */
export function buildMeasureRulerFigures(opts: {
  coordinates: Coord[];
  points: MeasurePoint[];
  candles?: MeasureCandle[];
  styles?: MeasureOverlayStyles | null;
}): FigureItem[] {
  const { coordinates, points, candles, styles } = opts;
  if (coordinates.length < 1) return [];
  if (coordinates.length < 2) {
    return buildMeasureAnchorFigures(coordinates[0]!);
  }
  const c0 = coordinates[0]!;
  const c1 = coordinates[1]!;
  const a = points[0];
  const b = points[1];
  const barCount = resolveBarCount(candles, a, b);
  const volumeSum = candles?.length
    ? sumVolumeInRange(candles, a?.timestamp, b?.timestamp)
    : null;
  const label = computeMeasureRulerLabel({
    priceA: Number(a?.value),
    priceB: Number(b?.value),
    timeAMs: a?.timestamp,
    timeBMs: b?.timestamp,
    barCount,
    volumeSum,
  });
  const tone = resolveMeasureTone(label?.up ?? true, styles);
  const figs: FigureItem[] = [
    {
      type: "rect",
      attrs: {
        x: Math.min(c0.x, c1.x),
        y: Math.min(c0.y, c1.y),
        width: Math.abs(c1.x - c0.x),
        height: Math.abs(c1.y - c0.y),
      },
      styles: {
        style: "stroke_fill",
        color: hexToRgba(tone, 0.14),
        borderColor: tone,
        borderSize: 1,
      },
    },
    ...buildMeasureDirectionArrow(c0, c1, tone),
  ];
  if (label) {
    // Stack lines — klinecharts text often ignores `\n`.
    const cx = (c0.x + c1.x) / 2;
    let y = Math.min(c0.y, c1.y) + 10;
    const lineH = 16;
    const pill = { ...measureLabelTextStylesFor(tone), size: 11 };
    for (const line of label.lines) {
      figs.push({
        type: "text",
        ignoreEvent: true,
        attrs: {
          x: cx,
          y,
          text: line,
          align: "center",
          baseline: "top",
        },
        styles: pill,
      });
      y += lineH;
    }
  }
  return appendBoxHitPads(figs, coordinates);
}

/** Always re-register so figure fixes replace the template (KC overwrites by name). */
function registerReplace(
  name: string,
  registerOverlay: RegisterOverlay,
  template: Record<string, unknown>,
) {
  registered.add(name);
  registerOverlay({ name, ...template });
}

type MeasureFigureCtx = {
  coordinates: Coord[];
  overlay: { points: MeasurePoint[]; styles?: MeasureOverlayStyles | null };
  chart?: { getDataList?: () => MeasureCandle[] };
};

/** Register measure overlays (always refresh templates so hit-pad fixes apply). */
export function ensureMeasureOverlays(registerOverlay: RegisterOverlay) {
  registerReplace("datePriceRange", registerOverlay, {
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    totalStep: 3,
    createPointFigures: (ctx: MeasureFigureCtx) =>
      buildDatePriceRangeFigures({
        coordinates: ctx.coordinates,
        points: ctx.overlay.points ?? [],
        candles: ctx.chart?.getDataList?.() ?? [],
        styles: ctx.overlay.styles ?? null,
      }),
  });
  registerReplace("measureRuler", registerOverlay, {
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    totalStep: 3,
    createPointFigures: (ctx: MeasureFigureCtx) =>
      buildMeasureRulerFigures({
        coordinates: ctx.coordinates,
        points: ctx.overlay.points ?? [],
        candles: ctx.chart?.getDataList?.() ?? [],
        styles: ctx.overlay.styles ?? null,
      }),
  });
  ensureAvwapOverlay(registerOverlay);
}
