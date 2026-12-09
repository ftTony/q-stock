/**
 * User drawing overlays: create + selection payload for style / text chrome.
 */

import { USER_DRAWINGS_GROUP } from "@/components/charts/candle-chart-trade-markers";
import type { LiveDrawingToolId } from "@/components/charts/chart-drawing-live";

export const DRAWING_STYLE_COLORS = [
  "#2962FF",
  "#F23645",
  "#089981",
  "#FF9800",
  "#9C27B0",
  "#787B86",
] as const;

export const DRAWING_LINE_WIDTHS = [1, 2, 3, 4] as const;
export const DRAWING_TEXT_SIZES = [10, 12, 14, 16, 18] as const;

export type DrawingLineStyle = "solid" | "dashed";

export type DrawingSelection = {
  id: string;
  name: string;
  /** Text annotation vs line/shape — drives which size control the bar shows. */
  kind: "line" | "text";
  lock: boolean;
  color: string;
  /** Stroke width for lines / shapes. */
  size: number;
  /** Font size for simpleAnnotation. */
  textSize: number;
  lineStyle: DrawingLineStyle;
  /** Viewport (fixed) coords — bar sits above the figure. */
  top: number;
  left: number;
};

export type AnnotationEditSession = {
  id: string;
  text: string;
  top: number;
  left: number;
};

export type DrawingChromeHandlers = {
  onSelect: (sel: DrawingSelection | null) => void;
  onAnnotateEdit: (edit: AnnotationEditSession) => void;
};

type PointLike = { timestamp?: number; dataIndex?: number; value?: number };

type OverlayLike = {
  id: string;
  name: string;
  lock?: boolean;
  extendData?: unknown;
  points?: PointLike[];
  styles?: {
    line?: { color?: string; size?: number; style?: string };
    text?: { color?: string; size?: number };
  } | null;
};

type OverlayEventLike = {
  pageX?: number;
  pageY?: number;
  overlay: OverlayLike;
};

export type UserDrawingChart = {
  createOverlay: (value: Record<string, unknown>) => unknown;
  overrideOverlay: (override: Record<string, unknown>) => boolean;
  removeOverlay: (filter?: { id?: string; groupId?: string }) => boolean;
  convertToPixel: (
    points: PointLike | PointLike[],
  ) =>
    | { x?: number; y?: number }
    | Array<{ x?: number; y?: number }>
    | null
    | undefined;
  getOverlays?: (filter?: { id?: string }) => OverlayLike[];
};

function asLineStyle(v: unknown): DrawingLineStyle {
  return v === "dashed" ? "dashed" : "solid";
}

/** Overlays that store editable text in extendData and open the text editor. */
const TEXT_ANNOTATION_NAMES = new Set<string>([
  "simpleAnnotation",
  "simpleTag",
  "callout",
  "note",
  "signpost",
  "tradeLog",
]);

export function isTextAnnotationTool(id: string): boolean {
  return TEXT_ANNOTATION_NAMES.has(id);
}

function isTextOverlay(name: string): boolean {
  return isTextAnnotationTool(name);
}

export function readDrawingSelectionStyles(overlay: OverlayLike): {
  color: string;
  size: number;
  textSize: number;
  lineStyle: DrawingLineStyle;
  lock: boolean;
  text: string;
  kind: "line" | "text";
} {
  const line = overlay.styles?.line;
  const textStyle = overlay.styles?.text;
  const color =
    (typeof line?.color === "string" && line.color) ||
    (typeof textStyle?.color === "string" && textStyle.color) ||
    DRAWING_STYLE_COLORS[0];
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
    size,
    textSize,
    lineStyle: asLineStyle(line?.style),
    lock: Boolean(overlay.lock),
    text,
    kind: isTextOverlay(overlay.name) ? "text" : "line",
  };
}

/** Midpoint of overlay points in viewport (fixed) coords; falls back to pageXY. */
export function resolveDrawingAnchor(
  chart: UserDrawingChart,
  overlay: OverlayLike,
  container: HTMLElement | null,
  fallback?: { pageX?: number; pageY?: number },
): { top: number; left: number } {
  const points = overlay.points;
  if (points?.length && container) {
    try {
      const raw = chart.convertToPixel(points);
      const arr = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
        (p): p is { x: number; y: number } =>
          typeof p?.x === "number" &&
          Number.isFinite(p.x) &&
          typeof p?.y === "number" &&
          Number.isFinite(p.y),
      );
      if (arr.length) {
        const rect = container.getBoundingClientRect();
        const xs = arr.map((p) => p.x);
        const ys = arr.map((p) => p.y);
        const left = rect.left + (Math.min(...xs) + Math.max(...xs)) / 2;
        const top = rect.top + Math.min(...ys) - 8;
        return { top, left };
      }
    } catch {
      /* fall through */
    }
  }
  return {
    top: fallback?.pageY ?? 80,
    left: fallback?.pageX ?? 120,
  };
}

export function buildOverlayStylePatch(opts: {
  color: string;
  size: number;
  textSize: number;
  lineStyle: DrawingLineStyle;
}): Record<string, unknown> {
  const { color, size, textSize, lineStyle } = opts;
  return {
    line: {
      color,
      size,
      style: lineStyle,
      dashedValue: [4, 3],
    },
    point: {
      color,
      activeColor: color,
      borderColor: color,
      activeBorderColor: color,
    },
    polygon: {
      color,
      borderColor: color,
    },
    rect: {
      borderColor: color,
      borderSize: size,
    },
    arc: {
      color,
      size,
      style: lineStyle,
    },
    text: {
      color,
      size: textSize,
    },
  };
}

function toSelection(
  chart: UserDrawingChart,
  overlay: OverlayLike,
  container: HTMLElement | null,
  event?: OverlayEventLike,
): DrawingSelection {
  const styles = readDrawingSelectionStyles(overlay);
  const anchor = resolveDrawingAnchor(chart, overlay, container, event);
  return {
    id: overlay.id,
    name: overlay.name,
    kind: styles.kind,
    lock: styles.lock,
    color: styles.color,
    size: styles.size,
    textSize: styles.textSize,
    lineStyle: styles.lineStyle,
    top: anchor.top,
    left: anchor.left,
  };
}

function toAnnotateEdit(
  chart: UserDrawingChart,
  overlay: OverlayLike,
  container: HTMLElement | null,
  event?: OverlayEventLike,
): AnnotationEditSession {
  const styles = readDrawingSelectionStyles(overlay);
  const anchor = resolveDrawingAnchor(chart, overlay, container, event);
  return {
    id: overlay.id,
    text: styles.text,
    top: anchor.top - 48,
    left: anchor.left,
  };
}

export type DrawingStylePatch = Partial<
  Pick<DrawingSelection, "color" | "size" | "textSize" | "lineStyle" | "lock">
>;

export function applyDrawingStyles(
  chart: UserDrawingChart,
  selection: DrawingSelection,
  patch: DrawingStylePatch,
): DrawingSelection {
  const next: DrawingSelection = {
    ...selection,
    ...patch,
  };
  chart.overrideOverlay({
    id: next.id,
    lock: next.lock,
    styles: buildOverlayStylePatch({
      color: next.color,
      size: next.size,
      textSize: next.textSize,
      lineStyle: next.lineStyle,
    }),
  });
  return next;
}

export function applyAnnotationText(
  chart: UserDrawingChart,
  id: string,
  text: string,
): void {
  // Empty clears custom label (simpleTag falls back to auto price).
  chart.overrideOverlay({
    id,
    extendData: text.length > 0 ? text : null,
  });
}

export function removeUserDrawing(chart: UserDrawingChart, id: string): void {
  chart.removeOverlay({ id });
}

/**
 * Create a user drawing overlay with selection chrome; text opens inline editor.
 */
export function createUserDrawingOverlay(
  chart: UserDrawingChart,
  tool: LiveDrawingToolId,
  container: HTMLElement | null,
  handlers: DrawingChromeHandlers,
): void {
  const isAnnotate = isTextAnnotationTool(tool);
  const isPriceTag = tool === "simpleTag";
  const isHighlighter = tool === "highlighter";

  chart.createOverlay({
    name: tool,
    groupId: USER_DRAWINGS_GROUP,
    // Price tag keeps auto price until the user commits custom text.
    ...(isAnnotate && !isPriceTag ? { extendData: "" } : {}),
    ...(isHighlighter
      ? {
          styles: {
            line: { size: 14, color: "rgba(255, 214, 10, 0.45)" },
          },
        }
      : {}),
    onDrawEnd: (event: OverlayEventLike) => {
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
      if (isAnnotate) {
        handlers.onAnnotateEdit(
          toAnnotateEdit(chart, event.overlay, container, event),
        );
      }
    },
    onSelected: (event: OverlayEventLike) => {
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
    },
    onDeselected: () => {
      handlers.onSelect(null);
    },
    onRemoved: () => {
      handlers.onSelect(null);
    },
    ...(isAnnotate
      ? {
          onDoubleClick: (event: OverlayEventLike) => {
            handlers.onSelect(
              toSelection(chart, event.overlay, container, event),
            );
            handlers.onAnnotateEdit(
              toAnnotateEdit(chart, event.overlay, container, event),
            );
          },
        }
      : {}),
  });
}
