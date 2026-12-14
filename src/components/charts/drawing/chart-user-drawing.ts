/**
 * User drawing overlays: create + selection payload for style / text chrome.
 */

import { USER_DRAWINGS_GROUP } from "@/components/charts/candle-chart-trade-markers";
import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";
import {
  overlayMagnetFields,
  shouldContinueAfterDrawEnd,
} from "@/components/charts/drawing/chart-drawing-interaction";
import {
  ANNOTATE_PALETTE,
  type AnnotateFillKind,
} from "@/components/charts/drawing/chart-annotate-overlay-style";
import {
  annotationHasFill,
  buildOverlayStylePatch,
  DRAWING_STYLE_COLORS,
  isPlainTextAnnotation,
  isTextAnnotationTool,
  readDrawingSelectionStyles,
  type DrawingLineStyle,
  type DrawingOverlayLike,
} from "@/components/charts/drawing/chart-drawing-styles";

export {
  annotationHasFill,
  buildOverlayStylePatch,
  DRAWING_FILL_COLORS,
  DRAWING_LINE_WIDTHS,
  DRAWING_STYLE_COLORS,
  DRAWING_TEXT_SIZES,
  isPlainTextAnnotation,
  isTextAnnotationTool,
  readDrawingSelectionStyles,
} from "@/components/charts/drawing/chart-drawing-styles";

export type { DrawingLineStyle } from "@/components/charts/drawing/chart-drawing-styles";

export type DrawingSelection = {
  id: string;
  name: string;
  /** Text annotation vs line/shape — drives which size control the bar shows. */
  kind: "line" | "text";
  /** Chip/card tools that expose a fill (paint bucket). */
  hasFill: boolean;
  /** Plain text (simpleAnnotation) — no text background plate. */
  plainText: boolean;
  lock: boolean;
  /** Stroke / ink color. */
  color: string;
  /** Fill / background when hasFill. */
  fillColor: string;
  /** Stroke width for lines / shapes. */
  size: number;
  /** Font size for text annotations. */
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

type OverlayLike = DrawingOverlayLike & {
  points?: PointLike[];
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
    hasFill: styles.hasFill,
    plainText: styles.plainText,
    lock: styles.lock,
    color: styles.color,
    fillColor: styles.fillColor,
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
  Pick<
    DrawingSelection,
    "color" | "fillColor" | "size" | "textSize" | "lineStyle" | "lock"
  >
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
      fillColor: next.hasFill ? next.fillColor : null,
      plainText: next.plainText,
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

/** Rebuild annotate edit session from an existing overlay id (style-bar edit). */
export function openAnnotationEditor(
  chart: UserDrawingChart,
  id: string,
  container: HTMLElement | null,
): AnnotationEditSession | null {
  const overlays = chart.getOverlays?.({ id }) ?? [];
  const overlay = overlays[0];
  if (!overlay) return null;
  return toAnnotateEdit(chart, overlay, container);
}

export function removeUserDrawing(chart: UserDrawingChart, id: string): void {
  chart.removeOverlay({ id });
}

export type CreateUserDrawingOptions = {
  magnet?: boolean;
  /**
   * Invoked after draw end when continuous restart is allowed
   * (non-annotate). Caller decides whether continuous is on.
   */
  onReadyForContinue?: (tool: LiveDrawingToolId) => void;
};

/**
 * Create a user drawing overlay with selection chrome; text opens inline editor.
 */
export function createUserDrawingOverlay(
  chart: UserDrawingChart,
  tool: LiveDrawingToolId,
  container: HTMLElement | null,
  handlers: DrawingChromeHandlers,
  options: CreateUserDrawingOptions = {},
): void {
  const isAnnotate = isTextAnnotationTool(tool);
  const isPriceTag = tool === "simpleTag";
  const isHighlighter = tool === "highlighter";
  const hasFill = annotationHasFill(tool);
  const plainText = isPlainTextAnnotation(tool);
  const defaultColor = DRAWING_STYLE_COLORS[0];
  const magnet = overlayMagnetFields(Boolean(options.magnet));
  const initialStyles = isHighlighter
    ? {
        line: { size: 14, color: "rgba(255, 214, 10, 0.45)" },
      }
    : buildOverlayStylePatch({
        color: hasFill
          ? ANNOTATE_PALETTE[tool as AnnotateFillKind].border
          : defaultColor,
        size: 1,
        textSize: 12,
        lineStyle: "solid",
        fillColor: hasFill
          ? ANNOTATE_PALETTE[tool as AnnotateFillKind].fill
          : null,
        plainText,
      });

  chart.createOverlay({
    name: tool,
    groupId: USER_DRAWINGS_GROUP,
    ...magnet,
    // Price tag keeps auto price until the user commits custom text.
    ...(isAnnotate && !isPriceTag ? { extendData: "" } : {}),
    styles: initialStyles,
    onDrawEnd: (event: OverlayEventLike) => {
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
      if (isAnnotate) {
        handlers.onAnnotateEdit(
          toAnnotateEdit(chart, event.overlay, container, event),
        );
        return;
      }
      // Continuous gate is caller's responsibility via shouldContinueAfterDrawEnd.
      if (
        options.onReadyForContinue &&
        shouldContinueAfterDrawEnd(tool, true)
      ) {
        options.onReadyForContinue(tool);
      }
    },
    onSelected: (event: OverlayEventLike) => {
      // Migrate pre-fix line chips (stroke-colored ink on blue plate).
      if (!isAnnotate && !isHighlighter) {
        const read = readDrawingSelectionStyles(event.overlay);
        chart.overrideOverlay({
          id: event.overlay.id,
          styles: buildOverlayStylePatch({
            color: read.color,
            size: read.size,
            textSize: read.textSize,
            lineStyle: read.lineStyle,
          }),
        });
      }
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
      // Re-open text field on select so users can edit after first commit.
      if (isAnnotate) {
        handlers.onAnnotateEdit(
          toAnnotateEdit(chart, event.overlay, container, event),
        );
      }
    },
    onPressedMoving: (event: OverlayEventLike) => {
      // Follow the figure — do not reset the text editor (uncommitted input).
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
    },
    onPressedMoveEnd: (event: OverlayEventLike) => {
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
          onClick: (event: OverlayEventLike) => {
            handlers.onSelect(
              toSelection(chart, event.overlay, container, event),
            );
            handlers.onAnnotateEdit(
              toAnnotateEdit(chart, event.overlay, container, event),
            );
          },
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
