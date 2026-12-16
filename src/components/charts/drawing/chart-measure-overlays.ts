/**
 * Date+price range measure overlay (两点框 + Δ价 / Δ% / 跨度).
 */

import { ensureAvwapOverlay } from "@/components/charts/drawing/chart-avwap-overlay";
import { contrastInk } from "@/components/charts/drawing/chart-annotate-overlay-style";
import { buildRectFigures, type Coord } from "@/components/charts/drawing/chart-shape-overlays";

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

/** High-contrast pill: theme up/down as fill, ink that reads on it. */
export function measureLabelTextStyles(up: boolean) {
  const colors = readUpDown();
  const backgroundColor = up ? colors.up : colors.down;
  return {
    color: contrastInk(backgroundColor),
    size: 12,
    weight: "600" as const,
    family: "sans-serif",
    backgroundColor,
    paddingLeft: 8,
    paddingRight: 8,
    paddingTop: 4,
    paddingBottom: 4,
    borderRadius: 2,
  };
}

/** Pure label math for the measure box. */
export function computeMeasureLabel(
  priceA: number,
  priceB: number,
  timeAMs?: number,
  timeBMs?: number,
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
  const up = priceDelta >= 0;
  const sign = up ? "+" : "";
  const span =
    spanDays > 0 ? ` · ${spanDays}d` : "";
  const text = `${sign}${priceDelta.toFixed(2)} (${sign}${pct.toFixed(2)}%)${span}`;
  return { text, up, priceDelta, pct, spanDays };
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

/** Rect + center label figures. */
export function buildDatePriceRangeFigures(opts: {
  coordinates: Coord[];
  points: MeasurePoint[];
}): Array<{ type: string; attrs: unknown; styles?: Record<string, unknown>; ignoreEvent?: boolean }> {
  const { coordinates, points } = opts;
  if (coordinates.length < 1) return [];
  if (coordinates.length < 2) {
    return buildMeasureAnchorFigures(coordinates[0]!);
  }
  const figs = [
    ...buildRectFigures(coordinates),
  ] as Array<{
    type: string;
    attrs: unknown;
    styles?: Record<string, unknown>;
    ignoreEvent?: boolean;
  }>;
  const a = points[0];
  const b = points[1];
  const label = computeMeasureLabel(
    Number(a?.value),
    Number(b?.value),
    a?.timestamp,
    b?.timestamp,
  );
  if (!label) return figs;
  const c0 = coordinates[0]!;
  const c1 = coordinates[1]!;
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
    styles: measureLabelTextStyles(label.up),
  });
  return figs;
}

function registerOnce(
  name: string,
  registerOverlay: RegisterOverlay,
  template: Record<string, unknown>,
) {
  if (registered.has(name)) return;
  registered.add(name);
  registerOverlay({ name, ...template });
}

/** Register measure overlays (idempotent). */
export function ensureMeasureOverlays(registerOverlay: RegisterOverlay) {
  registerOnce("datePriceRange", registerOverlay, {
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    totalStep: 3,
    createPointFigures: ({
      coordinates,
      overlay,
    }: {
      coordinates: Coord[];
      overlay: { points: MeasurePoint[] };
    }) =>
      buildDatePriceRangeFigures({
        coordinates,
        points: overlay.points ?? [],
      }),
  });
  ensureAvwapOverlay(registerOverlay);
}
