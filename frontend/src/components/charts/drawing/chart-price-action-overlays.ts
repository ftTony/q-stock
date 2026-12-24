/**
 * Manual price-action zone overlays (FVG). Neutral review marks — no auto-scan.
 */

import {
  hexToRgba,
  SHAPE_FILL_ALPHA,
} from "@/components/charts/drawing/chart-shape-fill";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib
type RegisterOverlay = (template: any) => unknown;

export type Coord = { x: number; y: number };

type FigureItem = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
  isCheckEvent?: boolean;
};

const FVG_STROKE = "#787B86";
const FVG_LABEL = "FVG";

/** Axis-aligned FVG rectangle from two corners + soft fill + label. */
export function buildFairValueGapFigures(
  coordinates: Coord[],
  opts?: { color?: string; fillAlpha?: number; label?: string },
): FigureItem[] {
  if (coordinates.length < 2) return [];
  const a = coordinates[0]!;
  const b = coordinates[1]!;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const width = Math.abs(b.x - a.x);
  const height = Math.abs(b.y - a.y);
  if (width < 1 && height < 1) return [];

  const stroke = opts?.color?.trim() || FVG_STROKE;
  const alpha = opts?.fillAlpha ?? SHAPE_FILL_ALPHA;
  const label = opts?.label ?? FVG_LABEL;

  return [
    {
      type: "rect",
      attrs: { x, y, width, height },
      styles: {
        style: "stroke_fill",
        color: hexToRgba(stroke, alpha),
        borderColor: stroke,
        borderSize: 1,
      },
    },
    {
      type: "text",
      isCheckEvent: false,
      attrs: {
        x: x + 4,
        y: y + 4,
        text: label,
        baseline: "top",
      },
      styles: {
        color: stroke,
        size: 11,
        weight: "500",
        family: "sans-serif",
        backgroundColor: "transparent",
        borderColor: "transparent",
        borderSize: 0,
      },
    },
  ];
}

export function ensurePriceActionOverlays(registerOverlay: RegisterOverlay) {
  registerOverlay({
    name: "fairValueGap",
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({
      coordinates,
      overlay,
    }: {
      coordinates: Coord[];
      overlay?: { styles?: { line?: { color?: string } } };
    }) =>
      buildFairValueGapFigures(coordinates, {
        color: overlay?.styles?.line?.color,
      }),
  });
}
