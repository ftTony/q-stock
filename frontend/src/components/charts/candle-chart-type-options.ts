import type { ChartCandleType } from "@/components/charts/candle-chart-settings";

/** Menu sections — candle / line-area / bar. */
export type ChartTypeGroupId = "candle" | "lineArea" | "bar";

export type ChartTypeGroup = {
  id: ChartTypeGroupId;
  /** i18n key under `symbol.*` */
  labelKey: string;
  types: ChartCandleType[];
};

/**
 * Grouped list for the toolbar menu.
 * Flat order: solid → hollow → heikin → line → markers → area → baseline →
 * OHLC → high-low → column.
 */
export const CHART_TYPE_GROUPS: ChartTypeGroup[] = [
  {
    id: "candle",
    labelKey: "chartTypeGroupCandle",
    types: ["candle", "candle_stroke", "heikin"],
  },
  {
    id: "lineArea",
    labelKey: "chartTypeGroupLineArea",
    types: ["line", "line_markers", "area", "baseline"],
  },
  {
    id: "bar",
    labelKey: "chartTypeGroupBar",
    types: ["ohlc", "high_low", "column"],
  },
];

/** Flat list (tests / iteration). */
export const CHART_TYPE_OPTIONS: ChartCandleType[] = CHART_TYPE_GROUPS.flatMap(
  (g) => g.types,
);

/** i18n keys under `symbol.*` */
export const CHART_TYPE_LABEL_KEY: Record<
  ChartCandleType,
  { full: string; short: string }
> = {
  candle: { full: "chartTypeCandle", short: "chartTypeCandleShort" },
  candle_stroke: {
    full: "chartTypeCandleStroke",
    short: "chartTypeCandleStrokeShort",
  },
  ohlc: { full: "chartTypeOhlc", short: "chartTypeOhlcShort" },
  high_low: { full: "chartTypeHighLow", short: "chartTypeHighLowShort" },
  column: { full: "chartTypeColumn", short: "chartTypeColumnShort" },
  line: { full: "chartTypeLine", short: "chartTypeLineShort" },
  line_markers: {
    full: "chartTypeLineMarkers",
    short: "chartTypeLineMarkersShort",
  },
  heikin: { full: "chartTypeHeikin", short: "chartTypeHeikinShort" },
  area: { full: "chartTypeArea", short: "chartTypeAreaShort" },
  baseline: { full: "chartTypeBaseline", short: "chartTypeBaselineShort" },
};
