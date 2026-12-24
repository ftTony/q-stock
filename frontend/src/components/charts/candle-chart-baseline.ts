/** Locked price-line overlay for the `baseline` chart type. */

export const CHART_BASELINE_GROUP = "qstock-chart-baseline";

/** Amber reference — distinct from last-price / MA lines. */
export const CHART_BASELINE_COLOR = "#e3a008";

type BaselineHost = {
  removeOverlay: (filter?: { groupId?: string }) => void;
  createOverlay: (value: {
    name: string;
    id?: string;
    groupId?: string;
    lock?: boolean;
    zLevel?: number;
    points: Array<{ value: number; timestamp?: number }>;
    styles?: Record<string, unknown>;
  }) => unknown;
  getDataList?: () => Array<{ close?: number; timestamp?: number }>;
  getVisibleRange?: () => { from: number; to: number };
};

export type BaselineAnchor = {
  value: number;
  timestamp?: number;
};

type FallbackBar = { time: number; close: number };

/** First visible bar close; falls back to loaded list / parent bars. */
export function resolveBaselineAnchor(
  chart: BaselineHost | null | undefined,
  fallbackBars?: FallbackBar[],
): BaselineAnchor | null {
  const list = chart?.getDataList?.() ?? [];
  if (list.length) {
    const range = chart?.getVisibleRange?.();
    const from =
      range && Number.isFinite(range.from)
        ? Math.max(0, Math.floor(range.from))
        : 0;
    const bar = list[Math.min(from, list.length - 1)] ?? list[0];
    const close = bar?.close;
    if (typeof close === "number" && Number.isFinite(close)) {
      const ts = bar?.timestamp;
      return {
        value: close,
        ...(typeof ts === "number" && Number.isFinite(ts)
          ? { timestamp: ts }
          : {}),
      };
    }
  }
  const fb = fallbackBars?.[0];
  if (fb && Number.isFinite(fb.close)) {
    return { value: fb.close, timestamp: fb.time * 1000 };
  }
  return null;
}

/** @deprecated Prefer resolveBaselineAnchor */
export function resolveBaselinePrice(
  chart: BaselineHost | null | undefined,
): number | null {
  return resolveBaselineAnchor(chart)?.value ?? null;
}

/** Replace / clear the baseline overlay (priceLine with label). */
export function syncChartBaseline(
  chart: BaselineHost | null | undefined,
  enabled: boolean,
  anchor: BaselineAnchor | number | null,
  color = CHART_BASELINE_COLOR,
) {
  if (!chart) return;
  chart.removeOverlay({ groupId: CHART_BASELINE_GROUP });
  const resolved: BaselineAnchor | null =
    typeof anchor === "number"
      ? Number.isFinite(anchor)
        ? { value: anchor }
        : null
      : anchor;
  if (!enabled || !resolved || !Number.isFinite(resolved.value)) return;
  chart.createOverlay({
    name: "priceLine",
    id: "qstock-baseline",
    groupId: CHART_BASELINE_GROUP,
    lock: true,
    zLevel: -1,
    points: [
      {
        value: resolved.value,
        ...(resolved.timestamp != null
          ? { timestamp: resolved.timestamp }
          : {}),
      },
    ],
    styles: {
      line: {
        style: "dashed",
        size: 2,
        color,
        dashedValue: [6, 4],
      },
      text: {
        style: "fill",
        color: "#1a1408",
        size: 10,
        family: "sans-serif",
        weight: "500",
        backgroundColor: color,
        borderColor: color,
        borderSize: 0,
        borderRadius: 2,
        paddingLeft: 4,
        paddingRight: 4,
        paddingTop: 2,
        paddingBottom: 2,
      },
    },
  });
}
