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
  type AnnotatePalette,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

export type Coord = { x: number; y: number };

export type AnnotateFigureOpts = {
  coordinates: Coord[];
  text: string;
  palette?: AnnotatePalette;
  /** From overlay.styles.text.size (style bar). */
  textSize?: number;
};

/**
 * Place the chip so `attach` is the corner nearest the anchor
 * (leader line meets a corner — TV-style callout, no speech notch).
 */
export function calloutChipRect(
  anchor: Coord,
  attach: Coord,
  w: number,
  h: number,
): { x: number; y: number; width: number; height: number } {
  const placements = [
    { x: attach.x, y: attach.y },
    { x: attach.x - w, y: attach.y },
    { x: attach.x, y: attach.y - h },
    { x: attach.x - w, y: attach.y - h },
  ];
  let best = placements[0];
  let bestDist = -1;
  for (const c of placements) {
    const cx = c.x + w / 2;
    const cy = c.y + h / 2;
    const d = (cx - anchor.x) ** 2 + (cy - anchor.y) ** 2;
    if (d > bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return { x: best.x, y: best.y, width: w, height: h };
}

/** Callout: thin leader to chip corner + rounded label (no bubble notch). */
export function buildCalloutFigures(opts: AnnotateFigureOpts) {
  const { coordinates, text } = opts;
  if (coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.callout;
  const fontSize = opts.textSize ?? 12;
  const anchor = coordinates[0];
  const attach =
    coordinates[1] ?? ({ x: anchor.x + 56, y: anchor.y - 36 } as Coord);
  const body = annotateLabel(text, "标注");
  const w = annotateTextWidth(body, 48, fontSize);
  const h = Math.max(22, Math.round(fontSize + 12));
  const chip = calloutChipRect(anchor, attach, w, h);
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [anchor, attach] },
      styles: { ...annotateLineStyle(p), size: 1 },
    },
    {
      type: "rect" as const,
      attrs: chip,
      styles: annotateRectStyle(p, 4),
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
      styles: annotateTextStyle(p, fontSize),
      ignoreEvent: true,
    },
  ];
}

/** Sticky note: parchment card + dog-ear. */
export function buildNoteFigures(opts: AnnotateFigureOpts) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.note;
  const fontSize = opts.textSize ?? 12;
  const c = opts.coordinates[0];
  const body = annotateLabel(opts.text, "便签");
  const w = Math.max(
    56,
    Math.min(140, annotateTextWidth(body, 56, fontSize)),
  );
  const h = Math.max(28, Math.round(fontSize * 2 + 8));
  const x = c.x - w / 2;
  const y = c.y - h - 10;
  const fold = 8;
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [c, { x: c.x, y: y + h }] },
      styles: annotateLineStyle(p),
      ignoreEvent: true,
    },
    {
      type: "rect" as const,
      attrs: { x, y, width: w, height: h },
      styles: annotateRectStyle(p, 1),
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
        x: c.x,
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
