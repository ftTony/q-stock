/**
 * Drawing toolbar taxonomy — strip groups + flyout catalogs.
 * Live `id` values match klinecharts overlay names; `comingSoon` is browse-only.
 */

import {
  isLiveDrawingTool,
  type LiveDrawingToolId,
} from "@/components/charts/drawing/chart-drawing-live";

export type { LiveDrawingToolId };
export { isLiveDrawingTool };

/** Icons may cover soon tools that are not creatable yet. */
export type DrawingIconId =
  | LiveDrawingToolId
  | "trendGroup"
  | "fibGroup"
  | "brushGroup"
  | "arrowGroup"
  | "shapeGroup"
  | "annotateGroup"
  | "measureGroup"
  | "text"
  | "priceTag";

export type DrawingCatalogTool = {
  id: string;
  labelKey: string;
  icon: DrawingIconId;
  comingSoon?: boolean;
};

export type DrawingStripGroupId =
  | "trend"
  | "fib"
  | "shapes"
  | "annotate"
  | "measure";

export type DrawingStripGroup = {
  id: DrawingStripGroupId;
  labelKey: string;
  icon: DrawingIconId;
  tools: readonly DrawingCatalogTool[];
};

/** @deprecated use LiveDrawingToolId — kept for older imports */
export type TrendLineToolId = Extract<
  LiveDrawingToolId,
  | "segment"
  | "rayLine"
  | "straightLine"
  | "horizontalStraightLine"
  | "horizontalRayLine"
  | "horizontalSegment"
  | "verticalStraightLine"
  | "verticalRayLine"
  | "verticalSegment"
  | "parallelStraightLine"
  | "priceLine"
  | "priceChannelLine"
>;

/** @deprecated */
export type DirectDrawingToolId = "fibonacciLine" | "brush";

/** @deprecated */
export type DrawingGroupTool = DrawingCatalogTool;

function live(
  id: LiveDrawingToolId,
  labelKey: string,
  icon: DrawingIconId = id,
): DrawingCatalogTool {
  return { id, labelKey, icon };
}

export const TREND_LINE_TOOLS: readonly DrawingCatalogTool[] = [
  live("segment", "drawSegment"),
  live("rayLine", "drawRay"),
  live("straightLine", "drawLine"),
  live("horizontalStraightLine", "drawHLine"),
  live("horizontalRayLine", "drawHRay"),
  live("horizontalSegment", "drawHSegment"),
  live("verticalStraightLine", "drawVLine"),
  live("verticalRayLine", "drawVRay"),
  live("verticalSegment", "drawVSegment"),
  live("parallelStraightLine", "drawParallel"),
  live("priceLine", "drawPrice"),
  live("priceChannelLine", "drawPriceChannel"),
];

export const FIB_TOOLS: readonly DrawingCatalogTool[] = [
  live("fibonacciLine", "drawFib"),
  live("fibExtension", "drawFibExtension", "fibExtension"),
  live("fibFan", "drawFibFan", "fibFan"),
  live("fibTimezone", "drawFibTimezone", "fibTimezone"),
  live("fibChannel", "drawFibChannel", "fibChannel"),
];

export const BRUSH_TOOLS: readonly DrawingCatalogTool[] = [
  live("brush", "drawBrush"),
  live("highlighter", "drawHighlighter", "highlighter"),
];

export const ARROW_TOOLS: readonly DrawingCatalogTool[] = [
  live("arrowMarker", "drawArrowMarker", "arrowMarker"),
  live("arrow", "drawArrow"),
  live("arrowUp", "drawArrowUp", "arrowUp"),
  live("arrowDown", "drawArrowDown", "arrowDown"),
];

export const SHAPE_TOOLS: readonly DrawingCatalogTool[] = [
  live("rect", "drawRect"),
  live("rotatedRect", "drawRotatedRect", "rotatedRect"),
  live("path", "drawPath", "path"),
  live("circle", "drawCircle", "circle"),
  live("ellipse", "drawEllipse", "ellipse"),
  live("polyline", "drawPolyline", "polyline"),
  live("triangle", "drawTriangle", "triangle"),
  live("arc", "drawArc", "arc"),
  live("curve", "drawCurve", "curve"),
  live("doubleCurve", "drawDoubleCurve", "doubleCurve"),
];

/** @deprecated use BRUSH_TOOLS + ARROW_TOOLS + SHAPE_TOOLS */
export const BRUSH_SHAPE_TOOLS: readonly DrawingCatalogTool[] = [
  ...BRUSH_TOOLS,
  ...ARROW_TOOLS,
  ...SHAPE_TOOLS,
];

/** Lean annotate set: text / price / callout / sticky / signpost / trade pin. */
export const ANNOTATE_TOOLS: readonly DrawingCatalogTool[] = [
  live("simpleAnnotation", "drawText"),
  live("simpleTag", "drawPriceTag"),
  live("callout", "drawCallout", "callout"),
  live("note", "drawNote", "note"),
  live("signpost", "drawSignpost", "signpost"),
  live("tradeLog", "drawTradeLog", "tradeLog"),
];

/** Measure: range box, ruler, positions, anchored VWAP. */
export const MEASURE_TOOLS: readonly DrawingCatalogTool[] = [
  live("datePriceRange", "drawDatePriceRange", "datePriceRange"),
  live("fairValueGap", "drawFairValueGap", "fairValueGap"),
  live("measureRuler", "drawMeasureRuler", "measureRuler"),
  live("longPosition", "drawLongPosition", "longPosition"),
  live("shortPosition", "drawShortPosition", "shortPosition"),
  live("anchoredVwap", "drawAnchoredVwap", "anchoredVwap"),
];

/**
 * Flyout sections under the single strip entry `shapes`
 * (笔刷 / 箭头 / 几何). Section ids are not strip group ids.
 */
export const SHAPE_FAMILY_SECTIONS: readonly {
  id: "brush" | "arrow" | "shape";
  labelKey: string;
  icon: DrawingIconId;
  tools: readonly DrawingCatalogTool[];
}[] = [
  {
    id: "brush",
    labelKey: "drawBrushGroup",
    icon: "brushGroup",
    tools: BRUSH_TOOLS,
  },
  {
    id: "arrow",
    labelKey: "drawArrowGroup",
    icon: "arrowGroup",
    tools: ARROW_TOOLS,
  },
  {
    id: "shape",
    labelKey: "drawShapeGroup",
    icon: "shapeGroup",
    tools: SHAPE_TOOLS,
  },
];

export function shapeFamilySectionForTool(
  toolId: string,
): (typeof SHAPE_FAMILY_SECTIONS)[number] | undefined {
  return SHAPE_FAMILY_SECTIONS.find((s) =>
    s.tools.some((t) => t.id === toolId),
  );
}

/** Strip groups (excludes pointer / clear). One entry for brush+arrow+geometry. */
export const DRAWING_STRIP_GROUPS: readonly DrawingStripGroup[] = [
  {
    id: "trend",
    labelKey: "drawTrendGroup",
    icon: "trendGroup",
    tools: TREND_LINE_TOOLS,
  },
  {
    id: "fib",
    labelKey: "drawFibGroup",
    icon: "fibGroup",
    tools: FIB_TOOLS,
  },
  {
    id: "shapes",
    labelKey: "drawShapeFamily",
    icon: "brushGroup",
    tools: [...BRUSH_TOOLS, ...ARROW_TOOLS, ...SHAPE_TOOLS],
  },
  {
    id: "annotate",
    labelKey: "drawAnnotateGroup",
    icon: "annotateGroup",
    tools: ANNOTATE_TOOLS,
  },
  {
    id: "measure",
    labelKey: "drawMeasureGroup",
    icon: "measureGroup",
    tools: MEASURE_TOOLS,
  },
];

/** Fib stays as group; brush no longer a lone direct button. */
export const DIRECT_DRAWING_TOOLS: readonly DrawingCatalogTool[] = [];

export function trendLineToolIds(): string[] {
  return TREND_LINE_TOOLS.map((t) => t.id);
}

export function isTrendLineTool(id: string): boolean {
  return TREND_LINE_TOOLS.some((t) => t.id === id);
}

export function findStripGroupForTool(
  toolId: string,
): DrawingStripGroup | undefined {
  return DRAWING_STRIP_GROUPS.find((g) =>
    g.tools.some((t) => t.id === toolId),
  );
}

export function allCatalogToolIds(): string[] {
  return DRAWING_STRIP_GROUPS.flatMap((g) => g.tools.map((t) => t.id));
}
