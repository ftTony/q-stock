/**
 * Y-axis scale type / side — klinecharts overrideYAxis + optional left mirror.
 */

import type { ChartYAxisSideScale } from "@/components/charts/candle-chart-settings";

/** Secondary left axis when both sides are enabled. */
export const MIRROR_Y_AXIS_ID = "qstock-mirror-y";

const FILL_PARENT_GAP = { top: 0.02, bottom: 0.08 } as const;

/**
 * Fallback right inset when inside Y-axis width is not measurable yet.
 * Matches flushEdge tick margins + ~6ch price text so MA/series stop
 * before the tick strip instead of painting through labels.
 */
export const FILL_PARENT_INSIDE_RIGHT_INSET = 56;

/** Above DrawWidget container z-index (1) so tick labels cover residual series. */
const INSIDE_Y_AXIS_Z_INDEX = "3";

export type ChartYAxisHost = {
  setOffsetRightDistance?: (distance: number) => void;
  overrideYAxis?: (yAxis: Record<string, unknown>) => void;
  createYAxis?: (yAxis: Record<string, unknown>) => string | null;
  removeYAxis?: (filter: { id?: string }) => boolean;
  getYAxes?: (filter?: { id?: string }) => unknown[];
  getSize?: (
    paneId?: string,
    position?: "root" | "main" | "yAxis",
  ) => { width?: number } | null;
  getDom?: (
    paneId?: string,
    position?: "root" | "main" | "yAxis",
  ) => HTMLElement | null;
};

export type ApplyChartYAxisOpts = {
  fillParent: boolean;
  reverse: boolean;
  leftScale: ChartYAxisSideScale;
  rightScale: ChartYAxisSideScale;
};

function normalizeSides(opts: ApplyChartYAxisOpts): {
  left: ChartYAxisSideScale;
  right: ChartYAxisSideScale;
} {
  const left = opts.leftScale;
  let right = opts.rightScale;
  if (left === "off" && right === "off") right = "normal";
  return { left, right };
}

function baseAxisFields(
  scale: Exclude<ChartYAxisSideScale, "off">,
  opts: ApplyChartYAxisOpts,
) {
  return {
    name: scale,
    reverse: opts.reverse,
    // Outside + right → klinecharts left-aligns ticks in the axis strip
    // (isFromZero), leaving a wide empty band before the rail. Inside draws
    // ticks on the pane edge with right-align.
    inside: true,
    ...(opts.fillParent ? { gap: FILL_PARENT_GAP } : {}),
  };
}

function hasMirrorAxis(chart: ChartYAxisHost): boolean {
  try {
    const list = chart.getYAxes?.({ id: MIRROR_Y_AXIS_ID }) ?? [];
    return Array.isArray(list) && list.length > 0;
  } catch {
    return false;
  }
}

function ensureMirror(
  chart: ChartYAxisHost,
  fields: Record<string, unknown>,
) {
  if (hasMirrorAxis(chart)) {
    chart.overrideYAxis?.({ id: MIRROR_Y_AXIS_ID, ...fields });
    return;
  }
  chart.createYAxis?.({
    id: MIRROR_Y_AXIS_ID,
    paneId: "candle_pane",
    ...fields,
  });
}

/** Keep last bar / MA clear of the inside-right tick strip. */
export function resolveFillParentRightInset(chart: ChartYAxisHost): number {
  const measured = chart.getSize?.("candle_pane", "yAxis")?.width;
  if (typeof measured === "number" && Number.isFinite(measured) && measured > 0) {
    return Math.ceil(measured);
  }
  return FILL_PARENT_INSIDE_RIGHT_INSET;
}

function raiseInsideYAxisAboveSeries(chart: ChartYAxisHost) {
  const el = chart.getDom?.("candle_pane", "yAxis");
  if (el) el.style.zIndex = INSIDE_Y_AXIS_Z_INDEX;
}

/**
 * fillParent + inside right axis: reserve the tick strip so series/MA do not
 * paint through price labels. Right axis off → flush to the rail edge.
 * Re-measures on the next frame once klinecharts has laid out the axis width.
 */
export function applyFillParentSeriesInset(
  chart: ChartYAxisHost,
  rightScale: ChartYAxisSideScale,
) {
  if (rightScale === "off") {
    chart.setOffsetRightDistance?.(0);
    return;
  }
  const apply = () => {
    chart.setOffsetRightDistance?.(resolveFillParentRightInset(chart));
    raiseInsideYAxisAboveSeries(chart);
  };
  apply();
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(apply);
  }
}

/**
 * Apply per-side price scales (normal / percentage / off), reverse, and
 * fill-parent gap. At least one side stays on (falls back to right=normal).
 */
export function applyChartYAxisOverride(
  chart: ChartYAxisHost,
  opts: ApplyChartYAxisOpts,
) {
  const { left, right } = normalizeSides(opts);

  if (right !== "off" && left !== "off") {
    chart.overrideYAxis?.({
      ...baseAxisFields(right, opts),
      position: "right",
    });
    ensureMirror(chart, {
      ...baseAxisFields(left, opts),
      position: "left",
    });
    if (opts.fillParent) applyFillParentSeriesInset(chart, right);
    return;
  }

  chart.removeYAxis?.({ id: MIRROR_Y_AXIS_ID });

  if (right !== "off") {
    chart.overrideYAxis?.({
      ...baseAxisFields(right, opts),
      position: "right",
    });
    if (opts.fillParent) applyFillParentSeriesInset(chart, right);
    return;
  }

  chart.overrideYAxis?.({
    ...baseAxisFields(left as Exclude<ChartYAxisSideScale, "off">, opts),
    position: "left",
  });
  if (opts.fillParent) applyFillParentSeriesInset(chart, "off");
}
