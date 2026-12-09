/**
 * Annotation overlays barrel — figures + register + style helpers.
 */

export { readOverlayText } from "@/components/charts/chart-annotate-overlay-style";
export { ensureAnnotateOverlays } from "@/components/charts/chart-annotate-overlay-register";
export type { Coord } from "@/components/charts/chart-annotate-overlay-figures";
export {
  buildCalloutFigures,
  buildNoteFigures,
  buildSignpostFigures,
  buildTradeLogFigures,
} from "@/components/charts/chart-annotate-overlay-figures";
