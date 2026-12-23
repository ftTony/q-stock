/**
 * Drawing interaction modes: magnet snap + continuous tool restart.
 * (Distinct from KLineCharts drawingMode:'continuous' freehand paths.)
 */

import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";
import { isTextAnnotationTool } from "@/components/charts/drawing/chart-drawing-styles";

export type OverlayMagnetMode = "normal" | "weak_magnet" | "strong_magnet";

/** KLineCharts OVERLAY_DRAW_STEP_FINISHED */
const DRAW_STEP_FINISHED = -1;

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

export type ProgressDrawingOverlay = {
  id?: string;
  groupId?: string;
  currentStep?: number;
  zLevel?: number;
  isDrawing?: () => boolean;
};

/** True while KLineCharts still treats the overlay as an in-progress draw. */
export function isOverlayStillDrawing(overlay: ProgressDrawingOverlay): boolean {
  if (typeof overlay.isDrawing === "function") {
    try {
      return overlay.isDrawing();
    } catch {
      /* fall through */
    }
  }
  if (typeof overlay.currentStep === "number") {
    return overlay.currentStep !== DRAW_STEP_FINISHED;
  }
  return false;
}

/** Hover/select elevates zLevel to MAX_SAFE_INTEGER; treat anything near that as stuck. */
export function isElevatedOverlayZLevel(zLevel: number | undefined): boolean {
  if (typeof zLevel !== "number" || !Number.isFinite(zLevel)) return false;
  return zLevel >= Number.MAX_SAFE_INTEGER / 2;
}

type CancelChart = {
  getOverlays?: (filter?: {
    groupId?: string;
    id?: string;
  }) => ProgressDrawingOverlay[];
  removeOverlay: (filter?: { id?: string; groupId?: string }) => boolean;
  overrideOverlay?: (override: Record<string, unknown>) => boolean;
};

/**
 * Remove in-progress overlays in a group (and any stray progress without group).
 * While any progress overlay exists, KC blocks hit-testing on completed drawings
 * (`isOverlayDrawing` → OverlayView skips figure children).
 */
export function cancelInProgressUserDrawings(
  chart: CancelChart,
  groupId: string,
): string[] {
  const byGroup = chart.getOverlays?.({ groupId }) ?? [];
  const all = chart.getOverlays?.({}) ?? [];
  const seen = new Set<string>();
  const removed: string[] = [];
  for (const o of [...byGroup, ...all]) {
    if (!o?.id || seen.has(o.id) || !isOverlayStillDrawing(o)) continue;
    seen.add(o.id);
    chart.removeOverlay({ id: o.id });
    removed.push(o.id);
  }
  return removed;
}

/**
 * Drop progress overlays and pin zLevel for completed ones.
 * Hover normally bumps zLevel to MAX_SAFE_INTEGER; without fixedZLevel that can
 * stick and leave the latest drawing permanently on top of earlier ones.
 */
export function normalizeUserDrawingHitState(
  chart: CancelChart,
  groupId: string,
): string[] {
  const removed = cancelInProgressUserDrawings(chart, groupId);
  if (typeof chart.overrideOverlay !== "function") return removed;
  const list = chart.getOverlays?.({ groupId }) ?? [];
  let order = 0;
  for (const o of list) {
    if (!o?.id || isOverlayStillDrawing(o)) continue;
    const nextZ = order;
    order += 1;
    // Always re-pin: clears stuck MAX and stops hover from re-elevating.
    chart.overrideOverlay({
      id: o.id,
      zLevel: nextZ,
      fixedZLevel: true,
    });
  }
  return removed;
}
