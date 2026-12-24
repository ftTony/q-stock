/**
 * Annotation overlays barrel — figures + register + style helpers.
 */

export { readOverlayText } from "@/components/charts/drawing/chart-annotate-overlay-style";
export {
  ensureAnnotateOverlays,
  refreshAnnotateOverlayFigures,
} from "@/components/charts/drawing/chart-annotate-overlay-register";
export type { Coord } from "@/components/charts/drawing/chart-annotate-overlay-figures";
export {
  buildCalloutFigures,
  buildNoteFigures,
  buildSignpostFigures,
  buildTradeLogFigures,
} from "@/components/charts/drawing/chart-annotate-overlay-figures";
