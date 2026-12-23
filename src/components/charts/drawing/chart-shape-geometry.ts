/**
 * Pure figure builders for brush / arrow / geometric shape overlays.
 */

import {
  closedShapeStyles,
  type ShapeFillOpts,
} from "@/components/charts/drawing/chart-shape-fill";

export type { ShapeFillOpts } from "@/components/charts/drawing/chart-shape-fill";
export {
  ARC_FILL_ALPHA,
  SHAPE_FILL_ALPHA,
} from "@/components/charts/drawing/chart-shape-fill";
export {
  buildArcFigures,
  buildCurveFigures,
  buildDoubleCurveFigures,
} from "@/components/charts/drawing/chart-shape-curves";

export type Coord = { x: number; y: number };

export type FigureItem = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
};

function dist(a: Coord, b: Coord) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function arrowHead(from: Coord, to: Coord, size: number): Coord[] {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return [
    to,
    {
      x: to.x - size * Math.cos(angle - Math.PI / 6),
      y: to.y - size * Math.sin(angle - Math.PI / 6),
    },
    {
      x: to.x - size * Math.cos(angle + Math.PI / 6),
      y: to.y - size * Math.sin(angle + Math.PI / 6),
    },
  ];
}

/** Axis-aligned rect. Pass `opts` for soft fill (shape tool); omit for stroke-only (measure). */
export function buildRectFigures(
  coordinates: Coord[],
  opts?: ShapeFillOpts,
) {
  if (coordinates.length < 2) return [];
  const a = coordinates[0]!;
  const b = coordinates[1]!;
  return [
    {
      type: "rect" as const,
      attrs: {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(b.x - a.x),
        height: Math.abs(b.y - a.y),
      },
      styles: opts ? closedShapeStyles(opts) : { style: "stroke" as const },
    },
  ];
}

export function buildArrowFigures(coordinates: Coord[], size = 10) {
  if (coordinates.length < 2) return [];
  const from = coordinates[0]!;
  const to = coordinates[1]!;
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [from, to] },
    },
    {
      type: "polygon" as const,
      attrs: { coordinates: arrowHead(from, to, size) },
      styles: { style: "fill" as const },
    },
  ];
}

/** Freehand highlighter path (same geometry as brush; thicker styles on template). */
export function buildHighlighterFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  return [
    {
      type: "line" as const,
      attrs: { coordinates },
      styles: {
        smooth: false,
        lineCap: "round" as const,
        lineJoin: "round" as const,
        size: 14,
      },
    },
  ];
}

/** Vertical marker arrow; dir -1 = up, +1 = down. Tip at click point. */
export function buildArrowMarkerFigures(
  coordinates: Coord[],
  dir: -1 | 1,
  size = 18,
) {
  if (coordinates.length < 1) return [];
  const tip = coordinates[0]!;
  const shaftEnd = { x: tip.x, y: tip.y - dir * size * 1.5 };
  const head = [
    tip,
    {
      x: tip.x - size * 0.45,
      y: tip.y - dir * size * 0.55,
    },
    {
      x: tip.x + size * 0.45,
      y: tip.y - dir * size * 0.55,
    },
  ];
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [tip, shaftEnd] },
    },
    {
      type: "polygon" as const,
      attrs: { coordinates: head },
      styles: { style: "fill" as const },
    },
  ];
}

/**
 * Diagonal arrow mark (TV 箭头标记) — match reference silhouette:
 * near-point tail → bold wedge body → large triangular head; all scale with len.
 */
export function buildArrowMarkFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  const from = coordinates[0]!;
  const to = coordinates[1]!;
  const len = dist(from, to);
  if (len < 2) return [];
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const px = -uy;
  const py = ux;
  // ~28% length for head; soft cap only for extreme drags.
  const headLen = Math.min(Math.max(len * 0.28, 14), 120);
  const headHalf = headLen * 0.75;
  // Point-like start; neck ~12% of length (bold wedge like the reference).
  const shaftHalfStart = Math.max(0.35, len * 0.003);
  const shaftHalfNeck = Math.min(headHalf * 0.78, Math.max(len * 0.12, 6));
  const neck = {
    x: to.x - ux * headLen,
    y: to.y - uy * headLen,
  };
  const pts = [
    { x: from.x + px * shaftHalfStart, y: from.y + py * shaftHalfStart },
    { x: neck.x + px * shaftHalfNeck, y: neck.y + py * shaftHalfNeck },
    { x: neck.x + px * headHalf, y: neck.y + py * headHalf },
    to,
    { x: neck.x - px * headHalf, y: neck.y - py * headHalf },
    { x: neck.x - px * shaftHalfNeck, y: neck.y - py * shaftHalfNeck },
    { x: from.x - px * shaftHalfStart, y: from.y - py * shaftHalfStart },
  ];
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: pts },
      styles: { style: "fill" as const },
    },
  ];
}

/** Ellipse from two-point bounding box (polygon approximation). */
export function buildEllipseFigures(
  coordinates: Coord[],
  opts?: ShapeFillOpts & { segments?: number },
) {
  if (coordinates.length < 2) return [];
  const a = coordinates[0]!;
  const b = coordinates[1]!;
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const rx = Math.abs(b.x - a.x) / 2;
  const ry = Math.abs(b.y - a.y) / 2;
  if (rx < 0.5 && ry < 0.5) return [];
  const pts: Coord[] = [];
  const n = Math.max(12, opts?.segments ?? 48);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) });
  }
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: pts },
      styles: closedShapeStyles(opts),
    },
  ];
}

/** Circle: center + rim (equal radius). */
export function buildCircleFigures(
  coordinates: Coord[],
  opts?: ShapeFillOpts & { segments?: number },
) {
  if (coordinates.length < 2) return [];
  const c = coordinates[0]!;
  const rim = coordinates[1]!;
  const r = dist(c, rim);
  if (r < 0.5) return [];
  const pts: Coord[] = [];
  const n = Math.max(12, opts?.segments ?? 48);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) });
  }
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: pts },
      styles: closedShapeStyles(opts),
    },
  ];
}

/**
 * Rotated rect: P0–P1 base edge, P2 sets height along perpendicular.
 */
export function buildRotatedRectFigures(
  coordinates: Coord[],
  opts?: ShapeFillOpts,
): FigureItem[] {
  if (coordinates.length < 2) return [];
  const p0 = coordinates[0]!;
  const p1 = coordinates[1]!;
  if (coordinates.length < 3) {
    return [
      {
        type: "line" as const,
        attrs: { coordinates: [p0, p1] },
      },
    ];
  }
  const p2 = coordinates[2]!;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [];
  const nx = -dy / len;
  const ny = dx / len;
  const h = (p2.x - p0.x) * nx + (p2.y - p0.y) * ny;
  const o0 = { x: p0.x + nx * h, y: p0.y + ny * h };
  const o1 = { x: p1.x + nx * h, y: p1.y + ny * h };
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: [p0, p1, o1, o0] },
      styles: closedShapeStyles(opts),
    },
  ];
}

/** Open polyline; finish early via double-click (klinecharts forceComplete). */
export function buildPolylineFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  return [
    {
      type: "line" as const,
      attrs: { coordinates },
      styles: {
        lineCap: "round" as const,
        lineJoin: "round" as const,
      },
    },
  ];
}

/** Path: polyline + arrowhead at the end. */
export function buildPathFigures(coordinates: Coord[], headSize = 10) {
  if (coordinates.length < 2) return [];
  const figs: FigureItem[] = [
    {
      type: "line",
      attrs: { coordinates },
      styles: {
        lineCap: "round",
        lineJoin: "round",
      },
    },
  ];
  const from = coordinates[coordinates.length - 2]!;
  const to = coordinates[coordinates.length - 1]!;
  figs.push({
    type: "polygon",
    attrs: { coordinates: arrowHead(from, to, headSize) },
    styles: { style: "fill" },
  });
  return figs;
}

/** Free triangle from three corners. */
export function buildTriangleFigures(
  coordinates: Coord[],
  opts?: ShapeFillOpts,
): FigureItem[] {
  if (coordinates.length < 3) {
    if (coordinates.length === 2) {
      return [
        {
          type: "line" as const,
          attrs: { coordinates: [coordinates[0]!, coordinates[1]!] },
        },
      ];
    }
    return [];
  }
  return [
    {
      type: "polygon" as const,
      attrs: {
        coordinates: [coordinates[0]!, coordinates[1]!, coordinates[2]!],
      },
      styles: closedShapeStyles(opts),
    },
  ];
}

