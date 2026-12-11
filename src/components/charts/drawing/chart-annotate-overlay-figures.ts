/**
 * Annotation figure builders — distinct silhouette + palette per tool.
 */

import {
  ANNOTATE_PALETTE,
  annotateFillPoly,
  annotateLabel,
  annotateLineStyle,
  annotateRectStyle,
  annotateTextStyle,
  annotateTextWidth,
  type AnnotatePalette,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

export type Coord = { x: number; y: number };

/** Callout: stem + blue chip + pointer notch. */
export function buildCalloutFigures(opts: {
  coordinates: Coord[];
  text: string;
  palette?: AnnotatePalette;
}) {
  const { coordinates, text } = opts;
  if (coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.callout;
  const anchor = coordinates[0];
  const box =
    coordinates[1] ?? ({ x: anchor.x + 52, y: anchor.y - 28 } as Coord);
  const body = annotateLabel(text, "标注");
  const w = annotateTextWidth(body, 44);
  const h = 22;
  const x = box.x - w / 2;
  const y = box.y - h - 6;
  const notch = [
    { x: box.x, y: box.y },
    { x: box.x - 5, y: y + h },
    { x: box.x + 5, y: y + h },
  ];
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [anchor, { x: box.x, y: box.y }] },
      styles: annotateLineStyle(p),
    },
    {
      type: "rect" as const,
      attrs: { x, y, width: w, height: h },
      styles: annotateRectStyle(p, 3),
    },
    {
      type: "polygon" as const,
      attrs: { coordinates: notch },
      styles: annotateFillPoly(p),
    },
    {
      type: "text" as const,
      attrs: {
        x: box.x,
        y: y + h / 2,
        text: body,
        align: "center",
        baseline: "middle",
      },
      styles: annotateTextStyle(p),
      ignoreEvent: true,
    },
  ];
}

/** Sticky note: parchment card + dog-ear. */
export function buildNoteFigures(opts: {
  coordinates: Coord[];
  text: string;
  palette?: AnnotatePalette;
}) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.note;
  const c = opts.coordinates[0];
  const body = annotateLabel(opts.text, "便签");
  const w = Math.max(56, Math.min(100, annotateTextWidth(body, 56)));
  const h = 36;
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
      styles: annotateTextStyle(p, 11),
      ignoreEvent: true,
    },
  ];
}

/** Signpost: pole + pennant. */
export function buildSignpostFigures(opts: {
  coordinates: Coord[];
  text: string;
  palette?: AnnotatePalette;
}) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.signpost;
  const c = opts.coordinates[0];
  const body = annotateLabel(opts.text, "路标");
  const poleH = 48;
  const top = { x: c.x, y: c.y - poleH };
  const w = annotateTextWidth(body, 40);
  const flagH = 18;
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
      styles: annotateTextStyle(p, 10),
      ignoreEvent: true,
    },
  ];
}

/** Trade log: pin + badge with left accent. */
export function buildTradeLogFigures(opts: {
  coordinates: Coord[];
  text: string;
  palette?: AnnotatePalette;
}) {
  if (opts.coordinates.length < 1) return [];
  const p = opts.palette ?? ANNOTATE_PALETTE.tradeLog;
  const c = opts.coordinates[0];
  const body = annotateLabel(opts.text, "交易");
  const w = annotateTextWidth(body, 36);
  const h = 18;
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
      styles: annotateTextStyle(p, 10),
      ignoreEvent: true,
    },
  ];
}
