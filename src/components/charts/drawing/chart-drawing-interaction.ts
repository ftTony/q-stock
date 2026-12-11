/**
 * Drawing interaction modes: magnet snap + continuous tool restart.
 * (Distinct from KLineCharts drawingMode:'continuous' freehand paths.)
 */

import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";
import { isTextAnnotationTool } from "@/components/charts/drawing/chart-drawing-styles";

export type OverlayMagnetMode = "normal" | "weak_magnet" | "strong_magnet";

export function overlayMagnetFields(magnet: boolean): {
  mode: OverlayMagnetMode;
  modeSensitivity?: number;
} {
  if (!magnet) return { mode: "normal" };
  return { mode: "weak_magnet", modeSensitivity: 8 };
}

/**
 * Whether to auto-start another createOverlay for the same tool after draw end.
 * Annotate tools open an inline editor — do not restart (avoids dual focus).
 */
export function shouldContinueAfterDrawEnd(
  tool: LiveDrawingToolId,
  continuous: boolean,
): boolean {
  if (!continuous) return false;
  if (isTextAnnotationTool(tool)) return false;
  return true;
}
