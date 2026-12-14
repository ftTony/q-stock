/**
 * Creatable drawing tool ids — tiny module for chart init path.
 * Full strip catalogs live in chart-drawing-groups (loaded with the strip).
 */

export type LiveDrawingToolId =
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
  | "fibonacciLine"
  | "fibExtension"
  | "fibFan"
  | "fibTimezone"
  | "brush"
  | "rect"
  | "arrow"
  | "highlighter"
  | "arrowUp"
  | "arrowDown"
  | "ellipse"
  | "triangle"
  | "polyline"
  | "simpleAnnotation"
  | "simpleTag"
  | "callout"
  | "note"
  | "signpost"
  | "tradeLog"
  | "datePriceRange"
  | "anchoredVwap";

const LIVE_IDS = new Set<string>([
  "segment",
  "rayLine",
  "straightLine",
  "horizontalStraightLine",
  "horizontalRayLine",
  "horizontalSegment",
  "verticalStraightLine",
  "verticalRayLine",
  "verticalSegment",
  "parallelStraightLine",
  "priceLine",
  "priceChannelLine",
  "fibonacciLine",
  "fibExtension",
  "fibFan",
  "fibTimezone",
  "brush",
  "rect",
  "arrow",
  "highlighter",
  "arrowUp",
  "arrowDown",
  "ellipse",
  "triangle",
  "polyline",
  "simpleAnnotation",
  "simpleTag",
  "callout",
  "note",
  "signpost",
  "tradeLog",
  "datePriceRange",
  "anchoredVwap",
]);

export function isLiveDrawingTool(id: string): id is LiveDrawingToolId {
  return LIVE_IDS.has(id);
}
