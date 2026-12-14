/**
 * Drawing style palettes + overlay style read/write helpers.
 */

import {
  ANNOTATE_PALETTE,
  contrastInk,
  type AnnotateFillKind,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

export const DRAWING_STYLE_COLORS = [
  "#2962FF",
  "#F23645",
  "#089981",
  "#FF9800",
  "#9C27B0",
  "#787B86",
] as const;

/** Fill chips for callout / note / signpost / tradeLog (TV paint-bucket). */
export const DRAWING_FILL_COLORS = [
  "#2962FF",
  "#F23645",
  "#089981",
  "#FF9800",
  "#9C27B0",
  "#FFF4B8",
  "#ECFDF5",
  "#FEF2F2",
  "#FFFFFF",
] as const;

export const DRAWING_LINE_WIDTHS = [1, 2, 3, 4] as const;
export const DRAWING_TEXT_SIZES = [10, 12, 14, 16, 18] as const;

export type DrawingLineStyle = "solid" | "dashed";

export type DrawingOverlayStyles = {
  line?: { color?: string; size?: number; style?: string };
  rect?: { color?: string; borderColor?: string; borderSize?: number };
  polygon?: { color?: string; borderColor?: string };
  text?: {
    color?: string;
    size?: number;
    backgroundColor?: string;
    borderColor?: string;
  };
};

export type DrawingOverlayLike = {
  id: string;
  name: string;
  lock?: boolean;
  extendData?: unknown;
  styles?: DrawingOverlayStyles | null;
};

/** Overlays that store editable text in extendData and open the text editor. */
const TEXT_ANNOTATION_NAMES = new Set<string>([
  "simpleAnnotation",
  "simpleTag",
  "callout",
  "note",
  "signpost",
  "tradeLog",
]);

const FILL_ANNOTATION_NAMES = new Set<string>([
  "callout",
  "note",
  "signpost",
  "tradeLog",
]);

export function isTextAnnotationTool(id: string): boolean {
  return TEXT_ANNOTATION_NAMES.has(id);
}

export function annotationHasFill(name: string): boolean {
  return FILL_ANNOTATION_NAMES.has(name);
}

export function isPlainTextAnnotation(name: string): boolean {
  return name === "simpleAnnotation";
}

function asLineStyle(v: unknown): DrawingLineStyle {
  return v === "dashed" ? "dashed" : "solid";
}

function defaultFillFor(name: string): string {
  if (name in ANNOTATE_PALETTE) {
    return ANNOTATE_PALETTE[name as AnnotateFillKind].fill;
  }
  return DRAWING_STYLE_COLORS[0];
}

export function readDrawingSelectionStyles(overlay: DrawingOverlayLike): {
  color: string;
  fillColor: string;
  hasFill: boolean;
  plainText: boolean;
  size: number;
  textSize: number;
  lineStyle: DrawingLineStyle;
  lock: boolean;
  text: string;
  kind: "line" | "text";
} {
  const line = overlay.styles?.line;
  const rect = overlay.styles?.rect;
  const textStyle = overlay.styles?.text;
  const hasFill = annotationHasFill(overlay.name);
  const plainText = isPlainTextAnnotation(overlay.name);
  const color =
    (typeof line?.color === "string" && line.color) ||
    (typeof rect?.borderColor === "string" && rect.borderColor) ||
    (typeof textStyle?.color === "string" && textStyle.color) ||
    DRAWING_STYLE_COLORS[0];
  const fillColor =
    (typeof rect?.color === "string" && rect.color) ||
    defaultFillFor(overlay.name);
  const size =
    typeof line?.size === "number" && line.size > 0 ? line.size : 1;
  const textSize =
    typeof textStyle?.size === "number" && textStyle.size > 0
      ? textStyle.size
      : 12;
  const text =
    typeof overlay.extendData === "string"
      ? overlay.extendData
      : overlay.extendData == null
        ? ""
        : String(overlay.extendData);
  return {
    color,
    fillColor,
    hasFill,
    plainText,
    size,
    textSize,
    lineStyle: asLineStyle(line?.style),
    lock: Boolean(overlay.lock),
    text,
    kind: isTextAnnotationTool(overlay.name) ? "text" : "line",
  };
}

export function buildOverlayStylePatch(opts: {
  color: string;
  size: number;
  textSize: number;
  lineStyle: DrawingLineStyle;
  /** When set, paints filled annotation cards (callout/note/…). */
  fillColor?: string | null;
  /** simpleAnnotation — transparent plate, ink only. */
  plainText?: boolean;
}): Record<string, unknown> {
  const { color, size, textSize, lineStyle, fillColor, plainText } = opts;
  const fill = fillColor ?? color;
  const textColor = plainText
    ? color
    : fillColor
      ? contrastInk(fill)
      : color;
  return {
    line: {
      color,
      size,
      style: lineStyle,
      dashedValue: [4, 3],
    },
    // Selection handles: white disc + stroke ring (matches common TV callout chrome).
    point: {
      color: "#FFFFFF",
      activeColor: "#FFFFFF",
      borderColor: color,
      activeBorderColor: color,
      borderSize: 2,
      activeBorderSize: 2,
      radius: 4,
      activeRadius: 5,
    },
    polygon: {
      color: fillColor ?? color,
      borderColor: color,
    },
    rect: {
      style: "stroke_fill",
      color: fillColor ?? "transparent",
      borderColor: color,
      borderSize: size,
    },
    arc: {
      color,
      size,
      style: lineStyle,
    },
    // Filled cards use rect/polygon for background; text stays ink-only.
    // Plain text also clears the klinecharts default blue plate.
    // Line tools: selected overlays paint price/time chips on the axes via
    // overlay.text — plate = stroke color, ink = contrast (never stroke-on-stroke).
    text:
      plainText || fillColor
        ? {
            color: textColor,
            size: textSize,
            backgroundColor: "transparent",
            borderColor: "transparent",
            borderSize: 0,
            borderRadius: 0,
            paddingLeft: 0,
            paddingRight: 0,
            paddingTop: 0,
            paddingBottom: 0,
          }
        : {
            color: contrastInk(color),
            size: textSize,
            backgroundColor: color,
            borderColor: color,
          },
  };
}
