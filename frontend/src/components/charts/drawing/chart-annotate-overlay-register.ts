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
  resolveAnnotateTextSize,
  type AnnotateFillKind,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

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

/**
 * Always replace the template. klinecharts `registerOverlay` overwrites by name;
 * skipping after first register left HMR / mid-session updates on the old
 * callout geometry (chip floating above the leader with a gap).
 */
function registerTemplate(
  name: string,
  registerOverlay: RegisterOverlay,
  template: Record<string, unknown>,
) {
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
  const textSize = resolveAnnotateTextSize(ctx.overlay.styles);
  const common = {
    coordinates: ctx.coordinates,
    text,
    palette,
    textSize,
  };
  if (kind === "callout") return buildCalloutFigures(common);
  if (kind === "note") return buildNoteFigures(common);
  if (kind === "signpost") return buildSignpostFigures(common);
  return buildTradeLogFigures(common);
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
  const fontSize = resolveAnnotateTextSize(ctx.overlay.styles, 12);
  const startX = ctx.coordinates[0].x;
  const startY = ctx.coordinates[0].y - 6;
  const stem = Math.max(40, Math.round(fontSize * 3.5));
  const lineEndY = startY - stem;
  const arrowEndY = lineEndY - 5;
  const ink =
    typeof ctx.overlay.styles?.text?.color === "string" &&
    ctx.overlay.styles.text.color
      ? ctx.overlay.styles.text.color
      : "#2962FF";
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
      styles: {
        color: ink,
        size: fontSize,
        backgroundColor: "transparent",
        borderColor: "transparent",
        borderSize: 0,
        paddingLeft: 0,
        paddingRight: 0,
        paddingTop: 0,
        paddingBottom: 0,
      },
      ignoreEvent: true,
    },
  ];
}

const ANNOTATE_TEMPLATE_NAMES = [
  "simpleAnnotation",
  "callout",
  "note",
  "signpost",
  "tradeLog",
] as const;

/**
 * Point existing overlay instances at the latest figure builders.
 * Instances bake `createPointFigures` at create time; re-register alone
 * only affects newly drawn overlays.
 */
export function refreshAnnotateOverlayFigures(chart: {
  getOverlays?: (filter?: { name?: string }) => Array<{ id: string }>;
  overrideOverlay?: (override: Record<string, unknown>) => boolean;
}) {
  if (!chart.getOverlays || !chart.overrideOverlay) return;
  for (const name of ANNOTATE_TEMPLATE_NAMES) {
    const list = chart.getOverlays({ name }) ?? [];
    for (const overlay of list) {
      chart.overrideOverlay({
        id: overlay.id,
        createPointFigures:
          name === "simpleAnnotation"
            ? (ctx: FigureCtx) => buildPlainTextFigures(ctx)
            : (ctx: FigureCtx) => figuresFor(name, ctx),
      });
    }
  }
}

/** Register lean annotation overlays (safe to call repeatedly). */
export function ensureAnnotateOverlays(registerOverlay: RegisterOverlay) {
  // Replace built-in simpleAnnotation so defaults never paint a blue plate.
  registerTemplate("simpleAnnotation", registerOverlay, {
    totalStep: 2,
    styles: PLAIN_TEXT_STYLES,
    createPointFigures: (ctx: FigureCtx) => buildPlainTextFigures(ctx),
  });

  // Two clicks: tip on chart → label position (same step model as segment).
  registerTemplate("callout", registerOverlay, {
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: (ctx: FigureCtx) => figuresFor("callout", ctx),
  });

  registerTemplate("note", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) => figuresFor("note", ctx),
  });

  registerTemplate("signpost", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) => figuresFor("signpost", ctx),
  });

  registerTemplate("tradeLog", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) => figuresFor("tradeLog", ctx),
  });
}
