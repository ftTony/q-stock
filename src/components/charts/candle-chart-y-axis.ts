/**
 * Y-axis scale type / side — klinecharts overrideYAxis + optional left mirror.
 */

import type { ChartYAxisSideScale } from "@/components/charts/candle-chart-settings";

/** Secondary left axis when both sides are enabled. */
export const MIRROR_Y_AXIS_ID = "qstock-mirror-y";

const FILL_PARENT_GAP = { top: 0.02, bottom: 0.08 } as const;

export type ChartYAxisHost = {
  setOffsetRightDistance?: (distance: number) => void;
  overrideYAxis?: (yAxis: Record<string, unknown>) => void;
  createYAxis?: (yAxis: Record<string, unknown>) => string | null;
  removeYAxis?: (filter: { id?: string }) => boolean;
  getYAxes?: (filter?: { id?: string }) => unknown[];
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

/**
 * Apply per-side price scales (normal / percentage / off), reverse, and
 * fill-parent gap. At least one side stays on (falls back to right=normal).
 */
export function applyChartYAxisOverride(
  chart: ChartYAxisHost,
  opts: ApplyChartYAxisOpts,
) {
  if (opts.fillParent) {
    chart.setOffsetRightDistance?.(0);
  }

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
    return;
  }

  chart.removeYAxis?.({ id: MIRROR_Y_AXIS_ID });

  if (right !== "off") {
    chart.overrideYAxis?.({
      ...baseAxisFields(right, opts),
      position: "right",
    });
    return;
  }

  chart.overrideYAxis?.({
    ...baseAxisFields(left as Exclude<ChartYAxisSideScale, "off">, opts),
    position: "left",
  });
}
