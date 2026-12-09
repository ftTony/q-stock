/**
 * Idempotent register of annotation overlay templates.
 */

import {
  buildCalloutFigures,
  buildNoteFigures,
  buildSignpostFigures,
  buildTradeLogFigures,
  type Coord,
} from "@/components/charts/chart-annotate-overlay-figures";
import { readOverlayText } from "@/components/charts/chart-annotate-overlay-style";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

type FigureCtx = {
  coordinates: Coord[];
  bounding: { width: number; height: number };
  overlay: { extendData?: unknown; points?: Array<{ value?: number }> };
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

/** Register lean annotation overlays (idempotent). */
export function ensureAnnotateOverlays(registerOverlay: RegisterOverlay) {
  registerOnce("callout", registerOverlay, {
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (ctx: FigureCtx) =>
      buildCalloutFigures({
        coordinates: ctx.coordinates,
        text: readOverlayText(ctx.overlay.extendData),
      }),
  });

  registerOnce("note", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) =>
      buildNoteFigures({
        coordinates: ctx.coordinates,
        text: readOverlayText(ctx.overlay.extendData),
      }),
  });

  registerOnce("signpost", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) =>
      buildSignpostFigures({
        coordinates: ctx.coordinates,
        text: readOverlayText(ctx.overlay.extendData),
      }),
  });

  registerOnce("tradeLog", registerOverlay, {
    ...ONE_POINT,
    createPointFigures: (ctx: FigureCtx) =>
      buildTradeLogFigures({
        coordinates: ctx.coordinates,
        text: readOverlayText(ctx.overlay.extendData),
      }),
  });
}
