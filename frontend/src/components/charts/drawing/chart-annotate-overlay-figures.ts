/**
 * Annotation figure builders — distinct silhouette + palette per tool.
 */

import {
  ANNOTATE_PALETTE,
  annotateLabel,
  annotateLineStyle,
  annotateRectStyle,
  annotateTextStyle,
  annotateTextWidth,
  colorWithAlpha,
  type AnnotatePalette,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

/**
 * Shared wash for chip + pointer so they read as one callout body
 * (grid stays visible underneath — see product reference screenshots).
 */
export const CALLOUT_BODY_ALPHA = 0.48;

export type Coord = { x: number; y: number };

export type AnnotateFigureOpts = {
  coordinates: Coord[];
  text: string;
  palette?: AnnotatePalette;
  /** From overlay.styles.text.size (style bar). */
  textSize?: number;
};

export type CalloutChipRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Place the chip so `attach` (point1 handle) is on a corner:
 * same side horizontally as the tip, opposite side vertically —
 * tip below-left → handle at top-left (reference callout).
 */
export function calloutChipRect(
  tip: Coord,
  attach: Coord,
  w: number,
  h: number,
): CalloutChipRect {
  const x = tip.x <= attach.x ? attach.x : attach.x - w;
  const y = tip.y >= attach.y ? attach.y : attach.y - h;
  return { x, y, width: w, height: h };
}

/**
 * Edge of the chip nearest the tip — host edge for a short pointer base
 * (not the full chip width — reference uses a narrow wedge).
 */
export function calloutTriangleBase(
  tip: Coord,
  chip: CalloutChipRect,
): [Coord, Coord] {
  const edges: [Coord, Coord][] = [
    [
      { x: chip.x, y: chip.y },
      { x: chip.x + chip.width, y: chip.y },
    ],
    [
      { x: chip.x, y: chip.y + chip.height },
      { x: chip.x + chip.width, y: chip.y + chip.height },
    ],
    [
      { x: chip.x, y: chip.y },
      { x: chip.x, y: chip.y + chip.height },
    ],
    [
      { x: chip.x + chip.width, y: chip.y },
      { x: chip.x + chip.width, y: chip.y + chip.height },
    ],
  ];
  let best = edges[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const edge of edges) {
    const mx = (edge[0].x + edge[1].x) / 2;
    const my = (edge[0].y + edge[1].y) / 2;
    const d = (mx - tip.x) ** 2 + (my - tip.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = edge;
    }
  }
  return best;
}

/** Pointer base length along the chip edge (px). */
export const CALLOUT_POINTER_BASE = 14;

/** Tip → short chip-edge base (narrow wedge, not full-width door). */
export function calloutTriangleCoords(
  tip: Coord,
  chip: CalloutChipRect,
): Coord[] {
  const [a, b] = calloutTriangleBase(tip, chip);
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const edgeLen = Math.hypot(ex, ey) || 1;
  const ux = ex / edgeLen;
  const uy = ey / edgeLen;
  // Project tip onto the edge; center a short base there.
  let s = (tip.x - a.x) * ux + (tip.y - a.y) * uy;
  s = Math.max(0, Math.min(edgeLen, s));
  const half = Math.min(CALLOUT_POINTER_BASE / 2, edgeLen / 2);
  let s0 = s - half;
  let s1 = s + half;
  if (s0 < 0) {
    s1 -= s0;
    s0 = 0;
  }
  if (s1 > edgeLen) {
    s0 -= s1 - edgeLen;
    s1 = edgeLen;
  }
  s0 = Math.max(0, s0);
  return [
    tip,
    { x: a.x + ux * s0, y: a.y + uy * s0 },
    { x: a.x + ux * s1, y: a.y + uy * s1 },
  ];
}

/**
 * Callout: two-point tool — point0 tip on chart, point1 label-corner handle.
 * Chip + pointer share one translucent wash (reference: teal wedge + box).
 */
export function buildCalloutFigures(opts: AnnotateFigureOpts) {
  const { coordinates, text } = opts;
  if (coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.callout;
  const fontSize = opts.textSize ?? 12;
  const tip = coordinates[0];
  // First click only: preview label above-right until the second point exists.
  const attach =
    coordinates[1] ?? ({ x: tip.x + 88, y: tip.y - 56 } as Coord);
  const body = annotateLabel(text, "添加文字");
  const w = annotateTextWidth(body, 56, fontSize);
  const h = Math.max(26, Math.round(fontSize + 14));
  const chip = calloutChipRect(tip, attach, w, h);
  const triangle = calloutTriangleCoords(tip, chip);
  const wash = colorWithAlpha(p.fill, CALLOUT_BODY_ALPHA);
  const stroke = colorWithAlpha(p.border, 0.65);
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: triangle },
      styles: {
        style: "stroke_fill" as const,
        color: wash,
        borderColor: stroke,
        borderSize: 1,
      },
    },
    {
      type: "rect" as const,
      attrs: chip,
      styles: {
        style: "stroke_fill" as const,
        color: wash,
        borderColor: stroke,
        borderSize: 1,
        borderRadius: 4,
      },
    },
    {
      type: "text" as const,
      attrs: {
        x: chip.x + chip.width / 2,
        y: chip.y + chip.height / 2,
        text: body,
        align: "center",
        baseline: "middle",
      },
      styles: annotateTextStyle(
        { ...p, text: p.text || "#F8FAFC" },
        fontSize,
      ),
      ignoreEvent: true,
    },
  ];
}

/**
 * Sticky note: one-point pin. Card floats above with a short triangle
 * stem to the pin (same language as callout, not a hairline).
 */
export function buildNoteFigures(opts: AnnotateFigureOpts) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.note;
  const fontSize = opts.textSize ?? 12;
  const pin = opts.coordinates[0];
  const body = annotateLabel(opts.text, "添加文字");
  const w = Math.max(
    56,
    Math.min(140, annotateTextWidth(body, 56, fontSize)),
  );
  const h = Math.max(28, Math.round(fontSize * 2 + 8));
  const gap = 6;
  const x = pin.x - w / 2;
  const y = pin.y - h - gap;
  const fold = 8;
  const baseHalf = Math.min(CALLOUT_POINTER_BASE / 2, w / 4);
  const cardBottom = y + h;
  return [
    {
      type: "polygon" as const,
      attrs: {
        coordinates: [
          pin,
          { x: pin.x - baseHalf, y: cardBottom },
          { x: pin.x + baseHalf, y: cardBottom },
        ],
      },
      styles: {
        style: "stroke_fill" as const,
        color: p.fill,
        borderColor: p.border,
        borderSize: 1,
      },
    },
    {
      type: "rect" as const,
      attrs: { x, y, width: w, height: h },
      styles: annotateRectStyle(p, 2),
    },
    {
      type: "polygon" as const,
      attrs: {
        coordinates: [
          { x: x + w - fold, y },
          { x: x + w, y: y + fold },
          { x: x + w - fold, y: y + fold },
        ],
      },
      styles: {
        style: "fill" as const,
        color: "#E8D48A",
        borderColor: p.border,
        borderSize: 1,
      },
    },
    {
      type: "text" as const,
      attrs: {
        x: pin.x,
        y: y + h / 2 + 1,
        text: body,
        align: "center",
        baseline: "middle",
      },
      styles: annotateTextStyle(p, fontSize),
      ignoreEvent: true,
    },
  ];
}

/** Signpost: pole + pennant. */
export function buildSignpostFigures(opts: AnnotateFigureOpts) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.signpost;
  const fontSize = opts.textSize ?? 12;
  const c = opts.coordinates[0];
  const body = annotateLabel(opts.text, "路标");
  const poleH = Math.max(48, Math.round(fontSize * 3 + 12));
  const top = { x: c.x, y: c.y - poleH };
  const w = annotateTextWidth(body, 40, fontSize);
  const flagH = Math.max(16, Math.round(fontSize + 6));
  const flag = [
    top,
    { x: top.x + w + 4, y: top.y + flagH / 2 },
    { x: top.x, y: top.y + flagH },
  ];
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [c, { x: c.x, y: top.y + flagH }] },
      styles: { ...annotateLineStyle(p), size: 2 },
    },
    {
      type: "circle" as const,
      attrs: { x: c.x, y: c.y, r: 2.5 },
      styles: { style: "fill" as const, color: p.border },
    },
    {
      type: "polygon" as const,
      attrs: { coordinates: flag },
      styles: {
        style: "stroke_fill" as const,
        color: p.fill,
        borderColor: p.border,
        borderSize: 1,
      },
    },
    {
      type: "text" as const,
      attrs: {
        x: top.x + w * 0.4,
        y: top.y + flagH / 2,
        text: body,
        align: "center",
        baseline: "middle",
      },
      styles: annotateTextStyle(p, fontSize),
      ignoreEvent: true,
    },
  ];
}

/** Trade log: pin + badge with left accent. */
export function buildTradeLogFigures(opts: AnnotateFigureOpts) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.tradeLog;
  const fontSize = opts.textSize ?? 12;
  const c = opts.coordinates[0];
  const body = annotateLabel(opts.text, "交易");
  const w = annotateTextWidth(body, 36, fontSize);
  const h = Math.max(16, Math.round(fontSize + 6));
  const x = c.x - w / 2;
  const y = c.y - h - 14;
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [c, { x: c.x, y: y + h }] },
      styles: annotateLineStyle(p),
      ignoreEvent: true,
    },
    {
      type: "circle" as const,
      attrs: { x: c.x, y: c.y, r: 3 },
      styles: {
        style: "stroke_fill" as const,
        color: "#FFFFFF",
        borderColor: p.border,
        borderSize: 2,
      },
    },
    {
      type: "rect" as const,
      attrs: { x, y, width: w, height: h },
      styles: annotateRectStyle(p, 2),
    },
    {
      type: "rect" as const,
      attrs: { x, y, width: 3, height: h },
      styles: {
        style: "fill" as const,
        color: p.border,
        borderColor: "transparent",
        borderSize: 0,
      },
      ignoreEvent: true,
    },
    {
      type: "text" as const,
      attrs: {
        x: c.x + 1,
        y: y + h / 2,
        text: body,
        align: "center",
        baseline: "middle",
      },
      styles: annotateTextStyle(p, fontSize),
      ignoreEvent: true,
    },
  ];
}
