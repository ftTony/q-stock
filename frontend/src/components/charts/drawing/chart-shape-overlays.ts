/**
 * Custom shape / arrow / brush overlays (klinecharts lacks most of these).
 * Geometry lives in chart-shape-geometry; names match LiveDrawingToolId.
 */

export type { Coord } from "@/components/charts/drawing/chart-shape-geometry";
export {
  buildArcFigures,
  buildArrowFigures,
  buildArrowMarkFigures,
  buildArrowMarkerFigures,
  buildCircleFigures,
  buildCurveFigures,
  buildDoubleCurveFigures,
  buildEllipseFigures,
  buildHighlighterFigures,
  buildPathFigures,
  buildPolylineFigures,
  buildRectFigures,
  buildRotatedRectFigures,
  buildTriangleFigures,
} from "@/components/charts/drawing/chart-shape-geometry";

import type { Coord } from "@/components/charts/drawing/chart-shape-geometry";
import {
  buildArcFigures,
  buildArrowFigures,
  buildArrowMarkFigures,
  buildArrowMarkerFigures,
  buildCircleFigures,
  buildCurveFigures,
  buildDoubleCurveFigures,
  buildEllipseFigures,
  buildHighlighterFigures,
  buildPathFigures,
  buildPolylineFigures,
  buildRectFigures,
  buildRotatedRectFigures,
  buildTriangleFigures,
} from "@/components/charts/drawing/chart-shape-geometry";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const POINT_DEFAULTS = {
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
} as const;

/** Always replace template so HMR / geometry fixes apply (KC overwrites by name). */
function registerTemplate(
  name: string,
  registerOverlay: RegisterOverlay,
  template: Record<string, unknown>,
) {
  registerOverlay({ name, ...template });
}

type FigCtx = {
  coordinates: Coord[];
  overlay?: { styles?: { line?: { color?: string } } };
};

function strokeColor(overlay?: FigCtx["overlay"]) {
  return typeof overlay?.styles?.line?.color === "string"
    ? overlay.styles.line.color
    : undefined;
}

/** Register custom brush / arrow / shape overlays. */
export function ensureShapeOverlays(registerOverlay: RegisterOverlay) {
  registerTemplate("rect", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates, overlay }: FigCtx) =>
      buildRectFigures(coordinates, { color: strokeColor(overlay) }),
  });

  registerTemplate("rotatedRect", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 4,
    createPointFigures: ({ coordinates, overlay }: FigCtx) =>
      buildRotatedRectFigures(coordinates, { color: strokeColor(overlay) }),
  });

  registerTemplate("arrow", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildArrowFigures(coordinates),
  });

  registerTemplate("arrowMarker", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildArrowMarkFigures(coordinates),
  });

  registerTemplate("highlighter", registerOverlay, {
    totalStep: 2,
    drawingMode: "continuous",
    needDefaultPointFigure: false,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildHighlighterFigures(coordinates),
  });

  registerTemplate("arrowUp", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 2,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildArrowMarkerFigures(coordinates, -1),
  });

  registerTemplate("arrowDown", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 2,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildArrowMarkerFigures(coordinates, 1),
  });

  registerTemplate("ellipse", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates, overlay }: FigCtx) =>
      buildEllipseFigures(coordinates, { color: strokeColor(overlay) }),
  });

  registerTemplate("circle", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates, overlay }: FigCtx) =>
      buildCircleFigures(coordinates, { color: strokeColor(overlay) }),
  });

  registerTemplate("triangle", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 4,
    createPointFigures: ({ coordinates, overlay }: FigCtx) =>
      buildTriangleFigures(coordinates, { color: strokeColor(overlay) }),
  });

  registerTemplate("polyline", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 50,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildPolylineFigures(coordinates),
  });

  registerTemplate("path", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 50,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildPathFigures(coordinates),
  });

  registerTemplate("arc", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 4,
    createPointFigures: ({ coordinates, overlay }: FigCtx) =>
      buildArcFigures(coordinates, { color: strokeColor(overlay) }),
  });

  registerTemplate("curve", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 4,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildCurveFigures(coordinates),
  });

  registerTemplate("doubleCurve", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 5,
    createPointFigures: ({ coordinates }: FigCtx) =>
      buildDoubleCurveFigures(coordinates),
  });
}
