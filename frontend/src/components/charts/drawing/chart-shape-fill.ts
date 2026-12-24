/** Soft fill helpers for closed shape overlays (circle / ellipse / triangle / arc). */

export type ShapeFillOpts = { color?: string; fillAlpha?: number };

/** Soft TV-like shape fill (~85% transparent). */
export const SHAPE_FILL_ALPHA = 0.16;
/** @deprecated use SHAPE_FILL_ALPHA */
export const ARC_FILL_ALPHA = SHAPE_FILL_ALPHA;

export function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(41,98,255,${alpha})`;
  const n = parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function closedShapeStyles(opts?: ShapeFillOpts) {
  const stroke = opts?.color?.trim() || "#2962FF";
  const alpha = opts?.fillAlpha ?? SHAPE_FILL_ALPHA;
  return {
    style: "stroke_fill" as const,
    color: hexToRgba(stroke, alpha),
    borderColor: stroke,
    borderSize: 1,
  };
}
