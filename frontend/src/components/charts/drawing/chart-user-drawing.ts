/**
 * User drawing overlays: create + selection payload for style / text chrome.
 */

import { USER_DRAWINGS_GROUP } from "@/components/charts/candle-chart-trade-markers";
import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";
import {
  cancelInProgressUserDrawings,
  normalizeUserDrawingHitState,
  overlayMagnetFields,
} from "@/components/charts/drawing/chart-drawing-interaction";
import { wrapCreatePointFiguresWithHitPads } from "@/components/charts/drawing/chart-drawing-hit-targets";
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
  /**
   * KC onDeselected — only clear chrome when this id is still selected.
   * Avoids nulling React selection when onSelected is skipped (ignoreEvent figure).
   */
  onDeselectOverlay: (id: string) => void;
  onAnnotateEdit: (edit: AnnotationEditSession) => void;
};

type HitFigureCtx = {
  coordinates?: Array<{ x?: number; y?: number }>;
};

type HitFigureFn = (ctx: HitFigureCtx) => unknown;

/** Original createPointFigures before our pad wrap (so we can rebind safely). */
const hitPadOriginals = new Map<string, HitFigureFn | undefined>();

/**
 * KC line hit-test is ~2px — without pads, hover never switches to pointer and
 * earlier drawings feel unselectable. Wrap createPointFigures with fat pads
 * along the polyline only (never an AABB box that steals hits from older lines).
 */
export function ensureEndpointHitTargets(
  chart: UserDrawingChart,
  overlayId: string,
): void {
  if (!overlayId) return;
  const existing = chart.getOverlays?.({ id: overlayId })?.[0] as
    | (OverlayLike & {
        createPointFigures?: HitFigureFn;
        styles?: Record<string, unknown> | null;
      })
    | undefined;
  if (!existing) return;
  if (!hitPadOriginals.has(overlayId)) {
    hitPadOriginals.set(overlayId, existing.createPointFigures);
  }
  const prev = hitPadOriginals.get(overlayId);
  // Touch styles so KC shouldUpdate().draw is true and figure children rebuild.
  chart.overrideOverlay({
    id: overlayId,
    createPointFigures: wrapCreatePointFiguresWithHitPads(prev, existing),
    styles: { ...(existing.styles ?? {}) },
  });
}

export function forgetEndpointHitTargets(overlayId: string): void {
  hitPadOriginals.delete(overlayId);
}

/** Re-apply hit pads to every completed user drawing (pointer / pan mode). */
export function ensureAllUserDrawingHitTargets(chart: UserDrawingChart): void {
  const list = chart.getOverlays?.({ groupId: USER_DRAWINGS_GROUP }) ?? [];
  for (const o of list) {
    if (!o?.id || o.name === "highlighter") continue;
    ensureEndpointHitTargets(chart, o.id);
  }
}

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
  getOverlays?: (filter?: {
    id?: string;
    groupId?: string;
    name?: string;
  }) => OverlayLike[];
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
  const existing = chart.getOverlays?.({ id: selection.id })?.[0];
  const hadLineColor =
    typeof existing?.styles?.line?.color === "string" &&
    existing.styles.line.color.length > 0;
  const styles = buildOverlayStylePatch({
    color: next.color,
    size: next.size,
    textSize: next.textSize,
    lineStyle: next.lineStyle,
    fillColor: next.hasFill ? next.fillColor : null,
    plainText: next.plainText,
  }) as Record<string, unknown>;
  // Keep measure ruler on theme up/down until the user explicitly picks a color.
  if (
    selection.name === "measureRuler" &&
    !hadLineColor &&
    patch.color === undefined &&
    styles.line &&
    typeof styles.line === "object"
  ) {
    const line = { ...(styles.line as Record<string, unknown>) };
    delete line.color;
    styles.line = line;
  }
  chart.overrideOverlay({
    id: next.id,
    lock: next.lock,
    styles,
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
   * Invoked after draw end for non-annotate tools.
   * Caller decides whether to restart (continuous) or exit to pointer.
   */
  onReadyForContinue?: (tool: LiveDrawingToolId) => void;
};

/** Cancel any in-progress user drawing so completed overlays can receive hits. */
export function cancelInProgressDrawings(chart: UserDrawingChart): string[] {
  return cancelInProgressUserDrawings(chart, USER_DRAWINGS_GROUP);
}

/**
 * Cancel progress + reset stuck MAX zLevels + ensure hover pads on all drawings.
 */
export function normalizeUserDrawings(chart: UserDrawingChart): string[] {
  const removed = normalizeUserDrawingHitState(chart, USER_DRAWINGS_GROUP);
  ensureAllUserDrawingHitTargets(chart);
  return removed;
}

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
  // Drop leftover progress + unstick hover-elevated zLevels before a new draw.
  normalizeUserDrawings(chart);

  const isAnnotate = isTextAnnotationTool(tool);
  const isPriceTag = tool === "simpleTag";
  const isHighlighter = tool === "highlighter";
  const hasFill = annotationHasFill(tool);
  const plainText = isPlainTextAnnotation(tool);
  const defaultColor = DRAWING_STYLE_COLORS[0];
  const magnet = overlayMagnetFields(Boolean(options.magnet));
  const isMeasureRuler = tool === "measureRuler";
  let initialStyles: Record<string, unknown> = isHighlighter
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
  // Measure ruler defaults to theme up/down until the user picks a color.
  if (isMeasureRuler && initialStyles.line && typeof initialStyles.line === "object") {
    const line = { ...(initialStyles.line as Record<string, unknown>) };
    delete line.color;
    initialStyles = { ...initialStyles, line };
  }

  const created = chart.createOverlay({
    name: tool,
    groupId: USER_DRAWINGS_GROUP,
    ...magnet,
    // Price tag keeps auto price until the user commits custom text.
    ...(isAnnotate && !isPriceTag ? { extendData: "" } : {}),
    styles: initialStyles,
    onDrawEnd: (event: OverlayEventLike) => {
      // Progress just completed — unstick MAX zLevel; pads make hover → pointer.
      normalizeUserDrawings(chart);
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
      if (isAnnotate) {
        handlers.onAnnotateEdit(
          toAnnotateEdit(chart, event.overlay, container, event),
        );
        return;
      }
      // Always exit drawing mode so older drawings (A) receive hits immediately.
      options.onReadyForContinue?.(tool);
    },
    onSelected: (event: OverlayEventLike) => {
      // Migrate pre-fix line chips (stroke-colored ink on blue plate).
      // Skip measure ruler with no explicit color — keep theme up/down auto tone.
      const measureAuto =
        isMeasureRuler &&
        !(
          typeof event.overlay.styles?.line?.color === "string" &&
          event.overlay.styles.line.color.length > 0
        );
      if (!isAnnotate && !isHighlighter && !measureAuto) {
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
      if (!isHighlighter && event.overlay.id) {
        ensureEndpointHitTargets(chart, event.overlay.id);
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

    onDeselected: (event: OverlayEventLike) => {
      if (event.overlay.id) handlers.onDeselectOverlay(event.overlay.id);
      else handlers.onSelect(null);
    },
    onRemoved: (event: OverlayEventLike) => {
      if (event.overlay.id) {
        forgetEndpointHitTargets(event.overlay.id);
        handlers.onDeselectOverlay(event.overlay.id);
      } else {
        handlers.onSelect(null);
      }
    },
    onClick: (event: OverlayEventLike) => {
      if (!isHighlighter && event.overlay.id) {
        ensureEndpointHitTargets(chart, event.overlay.id);
      }
      handlers.onSelect(toSelection(chart, event.overlay, container, event));
      if (isAnnotate) {
        handlers.onAnnotateEdit(
          toAnnotateEdit(chart, event.overlay, container, event),
        );
      }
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

  // Wrap as soon as the overlay exists so the first completed frame has pads.
  const createdId = Array.isArray(created) ? created[0] : created;
  if (!isHighlighter && typeof createdId === "string") {
    ensureEndpointHitTargets(chart, createdId);
  }
}
