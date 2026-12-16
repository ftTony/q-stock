/** Per-bar dots for `line_markers` — klinecharts `area.point` only pulses the last bar. */

export const LINE_MARKERS_INDICATOR = "QSTOCK_LINE_MARKERS";
export const LINE_MARKERS_INDICATOR_ID = "qstock-line-markers";
/** Match area line blue in candle-chart-styles. */
export const LINE_MARKERS_COLOR = "#1677FF";
/** Halo so dots stay readable on the blue stroke when zoomed out. */
export const LINE_MARKERS_BORDER = "#ffffff";

/** Radius from bar gap — dense zoom keeps a visible disc, sparse grows a bit. */
export function lineMarkerRadius(halfGapBar: number): number {
  const half = Number.isFinite(halfGapBar) ? halfGapBar : 2;
  if (half < 2) return 2.75;
  return Math.min(4, Math.max(2.5, half * 0.42));
}

export function lineMarkerCircleStyles() {
  return {
    style: "stroke_fill" as const,
    color: LINE_MARKERS_COLOR,
    borderSize: 1.25,
    borderColor: LINE_MARKERS_BORDER,
    borderStyle: "solid" as const,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type LineMarkersHost = {
  createIndicator: (
    value:
      | string
      | {
          name: string;
          id?: string;
          paneId?: string;
          shortName?: string;
          styles?: Record<string, unknown>;
        },
    isStack?: boolean,
  ) => string | null;
  removeIndicator: (filter?: { id?: string; name?: string }) => boolean;
  getIndicators?: (filter?: { id?: string; name?: string }) => unknown[];
};

let registered = false;

/** Idempotent register of the circle-on-close indicator. */
export function ensureLineMarkersIndicator(registerIndicator: RegisterIndicator) {
  if (registered) return;
  registered = true;
  registerIndicator({
    name: LINE_MARKERS_INDICATOR,
    shortName: "",
    series: "price",
    precision: 2,
    // ≥0 → source-over (above candle/area). Negative draws under the line.
    zLevel: 8,
    figures: [
      {
        key: "mark",
        type: "circle",
        attrs: ({
          barSpace,
        }: {
          barSpace?: { halfGapBar?: number };
        }) => ({ r: lineMarkerRadius(barSpace?.halfGapBar ?? 2) }),
        styles: () => lineMarkerCircleStyles(),
      },
    ],
    calc: (dataList: Array<{ close?: number }>) =>
      dataList.map((d) =>
        typeof d.close === "number" && Number.isFinite(d.close)
          ? { mark: d.close }
          : {},
      ),
    createTooltipDataSource: () => ({
      name: "",
      calcParamsText: "",
      features: [],
      legends: [],
    }),
  });
}

/** Reset register flag in tests. */
export function resetLineMarkersIndicatorForTests() {
  registered = false;
}

/** Create / remove the stacked candle-pane marker indicator. */
export function syncChartLineMarkers(
  chart: LineMarkersHost | null | undefined,
  enabled: boolean,
) {
  if (!chart) return;
  const existing =
    chart.getIndicators?.({ id: LINE_MARKERS_INDICATOR_ID }) ??
    chart.getIndicators?.({ name: LINE_MARKERS_INDICATOR }) ??
    [];
  if (existing.length) {
    chart.removeIndicator({ id: LINE_MARKERS_INDICATOR_ID });
    chart.removeIndicator({ name: LINE_MARKERS_INDICATOR });
  }
  if (!enabled) return;
  chart.createIndicator(
    {
      name: LINE_MARKERS_INDICATOR,
      id: LINE_MARKERS_INDICATOR_ID,
      paneId: "candle_pane",
      shortName: "",
      styles: {
        tooltip: { showRule: "none" },
        circles: [
          {
            style: "stroke_fill",
            borderSize: 1.25,
            borderColor: LINE_MARKERS_BORDER,
            noChangeColor: LINE_MARKERS_COLOR,
            upColor: LINE_MARKERS_COLOR,
            downColor: LINE_MARKERS_COLOR,
          },
        ],
      },
    },
    true,
  );
}
