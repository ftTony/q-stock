/**
 * Idempotent register of annotation overlay templates.
 */

import {
  buildCalloutFigures,
  buildNoteFigures,
  buildSignpostFigures,
  buildTradeLogFigures,
  type Coord,
} from "@/components/charts/drawing/chart-annotate-overlay-figures";
import {
  readOverlayText,
  resolveAnnotatePalette,
  type AnnotateFillKind,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

type OverlayStyles = {
  line?: { color?: string };
  rect?: { color?: string; borderColor?: string };
  text?: { color?: string; size?: number };
};

type FigureCtx = {
  coordinates: Coord[];
  bounding: { width: number; height: number };
  overlay: {
    extendData?: unknown;
    points?: Array<{ value?: number }>;
    styles?: OverlayStyles | null;
  };
};

function registerOnce(
  name: string,
  registerOverlay: RegisterOverlay,
  template: Record<string, unknown>,
) {
  if (registered.has(name)) return;
  registered.add(name);
  registerOverlay({ name, ...template });
}

const ONE_POINT = {
  totalStep: 2,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
} as const;

function figuresFor(
  kind: AnnotateFillKind,
  ctx: FigureCtx,
) {
  const text = readOverlayText(ctx.overlay.extendData);
  const palette = resolveAnnotatePalette(kind, ctx.overlay.styles);
  if (kind === "callout") {
    return buildCalloutFigures({
      coordinates: ctx.coordinates,
      text,
      palette,
    });
  }
  if (kind === "note") {
    return buildNoteFigures({
      coordinates: ctx.coordinates,
      text,
      palette,
    });
  }
  if (kind === "signpost") {
    return buildSignpostFigures({
      coordinates: ctx.coordinates,
      text,
      palette,
    });
  }
  return buildTradeLogFigures({
    coordinates: ctx.coordinates,
    text,
    palette,
  });
}

/** Plain text: same silhouette as KC simpleAnnotation, but no blue chip. */
const PLAIN_TEXT_STYLES = {
  line: { style: "dashed" as const },
  text: {
    color: "#2962FF",
    size: 12,
    backgroundColor: "transparent",
    borderColor: "transparent",
    borderSize: 0,
    borderRadius: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
};

function buildPlainTextFigures(ctx: FigureCtx) {
  const text = readOverlayText(ctx.overlay.extendData);
  if (ctx.coordinates.length < 1) return [];
  const startX = ctx.coordinates[0].x;
  const startY = ctx.coordinates[0].y - 6;
  const lineEndY = startY - 50;
  const arrowEndY = lineEndY - 5;
  return [
    {
      type: "line" as const,
      attrs: {
        coordinates: [
          { x: startX, y: startY },
          { x: startX, y: lineEndY },
        ],
      },
      ignoreEvent: true,
    },
    {
      type: "polygon" as const,
      attrs: {
        coordinates: [
          { x: startX, y: lineEndY },
          { x: startX - 4, y: arrowEndY },
          { x: startX + 4, y: arrowEndY },
        ],
      },
      ignoreEvent: true,
    },
    {
      type: "text" as const,
      attrs: {
        x: startX,
        y: arrowEndY,
        text,
        align: "center",
        baseline: "bottom",
      },
      ignoreEvent: true,
    },
  ];
}

/** Register lean annotation overlays (idempotent). */
export function ensureAnnotateOverlays(registerOverlay: RegisterOverlay) {
  // Replace built-in simpleAnnotation so defaults never paint a blue plate.
  registerOnce("simpleAnnotation", registerOverlay, {
    totalStep: 2,
    styles: PLAIN_TEXT_STYLES,
    createPointFigures: (ctx: FigureCtx) => buildPlainTextFigures(ctx),
  });

  registerOnce("callout", registerOverlay, {
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (ctx: FigureCtx) => figuresFor("callout", ctx),
  });

  registerOnce("note", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) => figuresFor("note", ctx),
  });

  registerOnce("signpost", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) => figuresFor("signpost", ctx),
  });

  registerOnce("tradeLog", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) => figuresFor("tradeLog", ctx),
  });
}
