/**
 * Drawing toolbar taxonomy — strip groups + flyout catalogs.
 * Live `id` values match klinecharts overlay names; `comingSoon` is browse-only.
 */

import {
  isLiveDrawingTool,
  type LiveDrawingToolId,
} from "@/components/charts/chart-drawing-live";

export type { LiveDrawingToolId };
export { isLiveDrawingTool };

/** Icons may cover soon tools that are not creatable yet. */
export type DrawingIconId =
  | LiveDrawingToolId
  | "trendGroup"
  | "fibGroup"
  | "brushGroup"
  | "annotateGroup"
  | "highlighter"
  | "arrow"
  | "arrowUp"
  | "arrowDown"
  | "rect"
  | "ellipse"
  | "triangle"
  | "polyline"
  | "text"
  | "callout"
  | "note"
  | "priceNote"
  | "comment"
  | "priceTag"
  | "signpost"
  | "tradeLog"
  | "ideaNote"
  | "fibExtension"
  | "fibFan"
  | "fibTimezone";

export type DrawingCatalogTool = {
  id: string;
  labelKey: string;
  icon: DrawingIconId;
  comingSoon?: boolean;
};

export type DrawingStripGroupId =
  | "trend"
  | "fib"
  | "brush"
  | "annotate";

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

function soon(
  id: string,
  labelKey: string,
  icon: DrawingIconId,
): DrawingCatalogTool {
  return { id, labelKey, icon, comingSoon: true };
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
  soon("fibExtension", "drawFibExtension", "fibExtension"),
  soon("fibFan", "drawFibFan", "fibFan"),
  soon("fibTimezone", "drawFibTimezone", "fibTimezone"),
];

export const BRUSH_SHAPE_TOOLS: readonly DrawingCatalogTool[] = [
  live("brush", "drawBrush"),
  live("rect", "drawRect"),
  live("arrow", "drawArrow"),
  soon("highlighter", "drawHighlighter", "highlighter"),
  soon("arrowUp", "drawArrowUp", "arrowUp"),
  soon("arrowDown", "drawArrowDown", "arrowDown"),
  soon("ellipse", "drawEllipse", "ellipse"),
  soon("triangle", "drawTriangle", "triangle"),
  soon("polyline", "drawPolyline", "polyline"),
];

export const ANNOTATE_TOOLS: readonly DrawingCatalogTool[] = [
  live("simpleAnnotation", "drawText"),
  live("simpleTag", "drawPriceTag"),
  soon("callout", "drawCallout", "callout"),
  soon("note", "drawNote", "note"),
  soon("comment", "drawComment", "comment"),
  soon("priceNote", "drawPriceNote", "priceNote"),
  soon("signpost", "drawSignpost", "signpost"),
  soon("tradeLog", "drawTradeLog", "tradeLog"),
  soon("ideaNote", "drawIdeaNote", "ideaNote"),
];

/** Strip groups (excludes pointer / clear). */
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
    id: "brush",
    labelKey: "drawBrushGroup",
    icon: "brushGroup",
    tools: BRUSH_SHAPE_TOOLS,
  },
  {
    id: "annotate",
    labelKey: "drawAnnotateGroup",
    icon: "annotateGroup",
    tools: ANNOTATE_TOOLS,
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
