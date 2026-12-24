/**
 * Long / short position plan boxes (entry → stop → target + R:R).
 */

import { contrastInk } from "@/components/charts/drawing/chart-annotate-overlay-style";
import { appendDrawingHitPads } from "@/components/charts/drawing/chart-drawing-hit-targets";
import type { Coord } from "@/components/charts/drawing/chart-shape-overlays";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

export type PositionSide = "long" | "short";

export type PositionPoint = { value?: number; timestamp?: number };

export type PositionSummary = {
  risk: number;
  reward: number;
  ratio: number | null;
  ratioText: string;
  validGeometry: boolean;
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
  if (!m) return `rgba(128,128,128,${alpha})`;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Pure R:R math; invalid geometry → ratio null / "—". */
export function computePositionSummary(
  entry: number,
  stop: number,
  target: number,
  side: PositionSide,
): PositionSummary {
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  const directionOk =
    side === "long"
      ? stop < entry && target > entry
      : stop > entry && target < entry;
  const validGeometry =
    Number.isFinite(entry) &&
    Number.isFinite(stop) &&
    Number.isFinite(target) &&
    risk > 1e-12 &&
    directionOk;
  if (!validGeometry) {
    return {
      risk,
      reward,
      ratio: null,
      ratioText: "—",
      validGeometry: false,
    };
  }
  const ratio = reward / risk;
  return {
    risk,
    reward,
    ratio,
    ratioText: `1 : ${ratio.toFixed(1)}`,
    validGeometry: true,
  };
}

function buildPositionFigures(opts: {
  coordinates: Coord[];
  points: PositionPoint[];
  bounding: { width: number };
  side: PositionSide;
}): Array<{
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
  ignoreEvent?: boolean;
}> {
  const { coordinates, points, bounding, side } = opts;
  if (coordinates.length < 3) return [];
  const entry = Number(points[0]?.value);
  const stop = Number(points[1]?.value);
  const target = Number(points[2]?.value);
  if (
    !Number.isFinite(entry) ||
    !Number.isFinite(stop) ||
    !Number.isFinite(target)
  ) {
    return [];
  }

  const c0 = coordinates[0]!;
  const c1 = coordinates[1]!;
  const c2 = coordinates[2]!;
  const startX = Math.min(c0.x, c1.x, c2.x);
  const endX = Math.max(bounding.width, startX + 40);
  const summary = computePositionSummary(entry, stop, target, side);
  const colors = readUpDown();
  const riskFill = hexToRgba(colors.down, 0.18);
  const rewardFill = hexToRgba(colors.up, 0.18);
  const lineColor = "#64748b";

  const figs: Array<{
    type: string;
    attrs: unknown;
    styles?: Record<string, unknown>;
    ignoreEvent?: boolean;
  }> = [];

  // Risk zone (entry ↔ stop) — keep hit-testable for selection.
  figs.push({
    type: "polygon",
    attrs: {
      coordinates: [
        { x: startX, y: c0.y },
        { x: endX, y: c0.y },
        { x: endX, y: c1.y },
        { x: startX, y: c1.y },
      ],
    },
    styles: {
      style: "fill",
      color: riskFill,
    },
  });

  // Reward zone (entry ↔ target)
  figs.push({
    type: "polygon",
    attrs: {
      coordinates: [
        { x: startX, y: c0.y },
        { x: endX, y: c0.y },
        { x: endX, y: c2.y },
        { x: startX, y: c2.y },
      ],
    },
    styles: {
      style: "fill",
      color: rewardFill,
    },
  });

  for (const y of [c0.y, c1.y, c2.y]) {
    figs.push({
      type: "line",
      attrs: {
        coordinates: [
          { x: startX, y },
          { x: endX, y },
        ],
      },
      styles: { color: lineColor, size: 1 },
    });
  }

  const labelY = (Math.min(c0.y, c1.y, c2.y) + Math.max(c0.y, c1.y, c2.y)) / 2;
  const pillBg = summary.validGeometry ? colors.up : "#64748b";
  figs.push({
    type: "text",
    ignoreEvent: true,
    attrs: {
      x: (startX + endX) / 2,
      y: labelY,
      text: summary.ratioText,
      align: "center",
      baseline: "middle",
    },
    styles: {
      color: contrastInk(pillBg),
      size: 12,
      weight: "600",
      family: "sans-serif",
      backgroundColor: pillBg,
      paddingLeft: 8,
      paddingRight: 8,
      paddingTop: 4,
      paddingBottom: 4,
      borderRadius: 2,
    },
  });

  return appendDrawingHitPads(figs, opts.coordinates);
}

export function buildLongPositionFigures(opts: {
  coordinates: Coord[];
  points: PositionPoint[];
  bounding: { width: number };
}) {
  return buildPositionFigures({ ...opts, side: "long" });
}

export function buildShortPositionFigures(opts: {
  coordinates: Coord[];
  points: PositionPoint[];
  bounding: { width: number };
}) {
  return buildPositionFigures({ ...opts, side: "short" });
}

type FigureCtx = {
  coordinates: Coord[];
  bounding: { width: number; height: number };
  overlay: { points: PositionPoint[] };
};

/** Register position overlays (re-register so hit-pad fixes apply). */
export function ensurePositionOverlays(registerOverlay: RegisterOverlay) {
  for (const name of ["longPosition", "shortPosition"] as const) {
    registered.add(name);
    registerOverlay({
      name,
      needDefaultPointFigure: true,
      needDefaultXAxisFigure: true,
      needDefaultYAxisFigure: true,
      totalStep: 4,
      createPointFigures: (ctx: FigureCtx) =>
        name === "longPosition"
          ? buildLongPositionFigures({
              coordinates: ctx.coordinates,
              points: ctx.overlay.points ?? [],
              bounding: ctx.bounding,
            })
          : buildShortPositionFigures({
              coordinates: ctx.coordinates,
              points: ctx.overlay.points ?? [],
              bounding: ctx.bounding,
            }),
    });
  }
}
