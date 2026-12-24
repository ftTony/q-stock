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
  | "fibChannel"
  | "brush"
  | "highlighter"
  | "arrowMarker"
  | "arrow"
  | "arrowUp"
  | "arrowDown"
  | "rect"
  | "rotatedRect"
  | "path"
  | "circle"
  | "ellipse"
  | "triangle"
  | "polyline"
  | "arc"
  | "curve"
  | "doubleCurve"
  | "simpleAnnotation"
  | "simpleTag"
  | "callout"
  | "note"
  | "signpost"
  | "tradeLog"
  | "datePriceRange"
  | "fairValueGap"
  | "anchoredVwap"
  | "measureRuler"
  | "longPosition"
  | "shortPosition";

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
  "fibChannel",
  "brush",
  "highlighter",
  "arrowMarker",
  "arrow",
  "arrowUp",
  "arrowDown",
  "rect",
  "rotatedRect",
  "path",
  "circle",
  "ellipse",
  "triangle",
  "polyline",
  "arc",
  "curve",
  "doubleCurve",
  "simpleAnnotation",
  "simpleTag",
  "callout",
  "note",
  "signpost",
  "tradeLog",
  "datePriceRange",
  "fairValueGap",
  "anchoredVwap",
  "measureRuler",
  "longPosition",
  "shortPosition",
]);

export function isLiveDrawingTool(id: string): id is LiveDrawingToolId {
  return LIVE_IDS.has(id);
}
