import type {
  DrawingIconId,
  LiveDrawingToolId,
} from "@/components/charts/drawing/chart-drawing-groups";

export type DrawingTool = "none" | LiveDrawingToolId;

const iconClass = "h-4 w-4";

function Svg({
  children,
  className = iconClass,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function DrawingToolIcon({
  tool,
  className = iconClass,
}: {
  tool: DrawingTool | DrawingIconId | "clear";
  className?: string;
}) {
  switch (tool) {
    case "none":
      return (
        <Svg className={className}>
          <path d="M8 11V6.5a1.5 1.5 0 0 1 3 0V11" />
          <path d="M11 10.5V5.5a1.5 1.5 0 0 1 3 0V11" />
          <path d="M14 10V7a1.5 1.5 0 0 1 3 0v6.5a5 5 0 0 1-5 5H11a5 5 0 0 1-4.5-2.7L5 13.5a1.5 1.5 0 0 1 2.5-1.6L8 13" />
        </Svg>
      );
    case "segment":
      return (
        <Svg className={className}>
          <circle cx="6" cy="18" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="18" cy="6" r="1.5" fill="currentColor" stroke="none" />
          <path d="M7.2 16.8 16.8 7.2" />
        </Svg>
      );
    case "rayLine":
      return (
        <Svg className={className}>
          <circle cx="6" cy="18" r="1.5" fill="currentColor" stroke="none" />
          <path d="M7.2 16.8 20 4" />
          <path d="M16.5 4H20v3.5" />
        </Svg>
      );
    case "straightLine":
      return (
        <Svg className={className}>
          <path d="M4 20 20 4" />
        </Svg>
      );
    case "horizontalStraightLine":
      return (
        <Svg className={className}>
          <path d="M3 12h18" />
        </Svg>
      );
    case "horizontalRayLine":
      return (
        <Svg className={className}>
          <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <path d="M6.5 12H21" />
          <path d="M18 9.5 21 12l-3 2.5" />
        </Svg>
      );
    case "horizontalSegment":
      return (
        <Svg className={className}>
          <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <path d="M6.5 12h11" />
        </Svg>
      );
    case "verticalStraightLine":
      return (
        <Svg className={className}>
          <path d="M12 3v18" />
        </Svg>
      );
    case "verticalRayLine":
      return (
        <Svg className={className}>
          <circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none" />
          <path d="M12 17.5V3" />
          <path d="M9.5 6 12 3l2.5 3" />
        </Svg>
      );
    case "verticalSegment":
      return (
        <Svg className={className}>
          <circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none" />
          <path d="M12 6.5v11" />
        </Svg>
      );
    case "parallelStraightLine":
      return (
        <Svg className={className}>
          <path d="M5 19 15 5" />
          <path d="M9 19 19 5" />
        </Svg>
      );
    case "fibonacciLine":
    case "fibGroup":
      // Retracement: horizontal levels
      return (
        <Svg className={className}>
          <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />
        </Svg>
      );
    case "fibExtension":
      // Extension: levels + short projection tick (no trend connectors)
      return (
        <Svg className={className}>
          <path d="M4 7h16M4 12h16M4 17h16" />
          <path d="M18 7v10" />
        </Svg>
      );
    case "fibFan":
      // Fan: rays from a corner
      return (
        <Svg className={className}>
          <path d="M5 19V5" />
          <path d="M5 19h14" />
          <path d="M5 19 19 14M5 19 19 9M5 19 16 5" />
        </Svg>
      );
    case "fibTimezone":
      // Time zones: vertical intervals
      return (
        <Svg className={className}>
          <path d="M6 4v16M11 4v16M15 4v16M18 4v16" />
        </Svg>
      );
    case "fibChannel":
      // Parallel channel with mid levels
      return (
        <Svg className={className}>
          <path d="M4 18 12 6M8 20 16 8M12 20 20 8" />
        </Svg>
      );
    case "priceLine":
    case "priceTag":
      return (
        <Svg className={className}>
          <path d="M3 12h12" />
          <rect x="15" y="9" width="6" height="6" rx="1" />
        </Svg>
      );
    case "priceChannelLine":
      return (
        <Svg className={className}>
          <path d="M4 18 16 6" />
          <path d="M6 20 18 8" />
          <path d="M8 16 20 4" />
        </Svg>
      );
    case "trendGroup":
      return (
        <Svg className={className}>
          <path d="M4 20 20 4" />
          <path d="M14 4h6v6" />
        </Svg>
      );
    case "brush":
    case "brushGroup":
    case "highlighter":
      return (
        <Svg className={className}>
          <path d="M4 20c2-1 3-3 4-5l9-9a2.1 2.1 0 0 1 3 3l-9 9c-2 1-4 2-7 2z" />
          <path d="M14 7l3 3" />
        </Svg>
      );
    case "arrowGroup":
    case "arrow":
      return (
        <Svg className={className}>
          <path d="M6 18 18 6" />
          <path d="M10 6h8v8" />
        </Svg>
      );
    case "arrowMarker":
      return (
        <Svg className={className}>
          <path d="M5 17 15 7" />
          <path d="M9 7h6v6" />
          <path d="M5 17l3-1 1 3z" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "arrowUp":
      return (
        <Svg className={className}>
          <path d="M12 19V5" />
          <path d="M7 10l5-5 5 5" />
        </Svg>
      );
    case "arrowDown":
      return (
        <Svg className={className}>
          <path d="M12 5v14" />
          <path d="M7 14l5 5 5-5" />
        </Svg>
      );
    case "shapeGroup":
    case "rect":
      return (
        <Svg className={className}>
          <rect x="5" y="6" width="14" height="12" />
        </Svg>
      );
    case "rotatedRect":
      return (
        <Svg className={className}>
          <path d="M7 16 14 5l5 3-7 11z" />
        </Svg>
      );
    case "path":
      return (
        <Svg className={className}>
          <path d="M4 16 9 10l4 4 6-8" />
          <path d="M16 6h4v4" />
        </Svg>
      );
    case "circle":
      return (
        <Svg className={className}>
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "ellipse":
      return (
        <Svg className={className}>
          <ellipse cx="12" cy="12" rx="8" ry="5.5" />
        </Svg>
      );
    case "triangle":
      return (
        <Svg className={className}>
          <path d="M12 5 20 19H4z" />
        </Svg>
      );
    case "polyline":
      return (
        <Svg className={className}>
          <path d="M4 16 8 8l4 6 4-8 4 6" />
        </Svg>
      );
    case "arc":
      return (
        <Svg className={className}>
          <path d="M5 17a9 9 0 0 1 14-1" />
          <circle cx="5" cy="17" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="19" cy="16" r="1.2" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "curve":
      return (
        <Svg className={className}>
          <path d="M4 16c4-10 8 2 16-8" />
        </Svg>
      );
    case "doubleCurve":
      return (
        <Svg className={className}>
          <path d="M4 14c3-8 5 6 8 0s5 6 8-2" />
        </Svg>
      );
    case "simpleAnnotation":
    case "text":
    case "annotateGroup":
      return (
        <Svg className={className}>
          <path d="M5 6h14" />
          <path d="M12 6v12" />
          <path d="M8 18h8" />
        </Svg>
      );
    case "simpleTag":
    case "priceTag":
      return (
        <Svg className={className}>
          <path d="M4 12h11" />
          <path d="M15 8h5l-2 4 2 4h-5" />
        </Svg>
      );
    case "callout":
      return (
        <Svg className={className}>
          <path d="M5 6h14v9H9l-4 3V6z" />
        </Svg>
      );
    case "note":
      return (
        <Svg className={className}>
          <path d="M7 4h8l4 4v12H7z" />
          <path d="M15 4v4h4" />
          <path d="M9 12h6M9 15h6" />
        </Svg>
      );
    case "signpost":
      return (
        <Svg className={className}>
          <path d="M12 20V4" />
          <path d="M12 6h7l-1.5 2.5L19 11H12" />
        </Svg>
      );
    case "tradeLog":
      return (
        <Svg className={className}>
          <path d="M6 18V9l3 3 3-5 3 4 3-2v9" />
        </Svg>
      );
    case "measureGroup":
    case "fairValueGap":
      return (
        <Svg className={className}>
          <rect x="5" y="7" width="14" height="10" rx="0" />
          <path d="M5 12h14" />
        </Svg>
      );
    case "datePriceRange":
      // Soft box + H/V arrows (matches TV date-price-range silhouette).
      return (
        <Svg className={className}>
          <rect x="4" y="6" width="16" height="12" opacity="0.35" />
          <path d="M5 12h11" />
          <path d="M14 10l3 2-3 2" />
          <path d="M12 7v8" />
          <path d="M10 13l2 3 2-3" />
        </Svg>
      );
    case "measureRuler":
      return (
        <Svg className={className}>
          <path d="M5 19 19 5" />
          <path d="M7 17h3M10 14h3M13 11h3" />
        </Svg>
      );
    case "longPosition":
      return (
        <Svg className={className}>
          <path d="M5 16h14" />
          <path d="M5 10h14" />
          <path d="M5 6h14" />
          <path d="M8 16v-6M16 10V6" />
        </Svg>
      );
    case "shortPosition":
      return (
        <Svg className={className}>
          <path d="M5 8h14" />
          <path d="M5 14h14" />
          <path d="M5 18h14" />
          <path d="M8 8v6M16 14v4" />
        </Svg>
      );
    case "anchoredVwap":
      return (
        <Svg className={className}>
          <path d="M5 16 9 10l3 4 4-7 3 3" />
          <circle cx="5" cy="16" r="1.6" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "clear":
      return (
        <Svg className={className}>
          <path d="M4 7h16" />
          <path d="M9 7V5h6v2" />
          <path d="M7 7l1 12h8l1-12" />
        </Svg>
      );
    default:
      return null;
  }
}
