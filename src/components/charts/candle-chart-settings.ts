/** Persisted chart UI prefs (client-only). */

import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";

const STORAGE_KEY = "qstock.chartSettings.v1";

export type ChartCandleType =
  | "candle"
  | "candle_stroke"
  | "ohlc"
  | "column"
  | "line"
  | "heikin"
  | "area";

export type ChartPriceAdjust = "none" | "forward" | "backward";

export type ChartUiSettings = {
  /** Show paper buy/sell markers on the candle pane. */
  showTradeMarkers: boolean;
  /**
   * US intraday only: include pre / post / overnight minute bars.
   * Off = regular session (09:30–16:00 ET).
   */
  includeExtendedHours: boolean;
  /**
   * Daily+ candles price adjust: none (不复权) / forward (前复权) /
   * backward (后复权).
   */
  priceAdjust: ChartPriceAdjust;
  /** Show corporate-action flags (split / reverse-split / ex-dividend). */
  showCorporateEvents: boolean;
  /**
   * Left drawing strip (trend / fib / …). Off by default — enable in
   * chart settings when needed.
   */
  showDrawingTools: boolean;
  /** Overlay / sub-pane indicators. */
  indicators: IndicatorFlags;
  /**
   * Explicit chart style. When omitted, resolve by resolution
   * (intraday timeline → area, else candle).
   */
  chartType?: ChartCandleType;
};

export const DEFAULT_INDICATOR_FLAGS: IndicatorFlags = {
  ma: true,
  ema: false,
  boll: false,
  rsi: false,
  macd: false,
};

export const DEFAULT_CHART_UI_SETTINGS: ChartUiSettings = {
  showTradeMarkers: true,
  includeExtendedHours: false,
  priceAdjust: "forward",
  showCorporateEvents: true,
  showDrawingTools: false,
  indicators: { ...DEFAULT_INDICATOR_FLAGS },
};

const DEFAULTS = DEFAULT_CHART_UI_SETTINGS;

const CHART_TYPES = new Set<ChartCandleType>([
  "candle",
  "candle_stroke",
  "ohlc",
  "column",
  "line",
  "heikin",
  "area",
]);

export function isChartCandleType(v: unknown): v is ChartCandleType {
  return typeof v === "string" && CHART_TYPES.has(v as ChartCandleType);
}

function parseIndicators(raw: unknown): IndicatorFlags {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_INDICATOR_FLAGS };
  }
  const o = raw as Record<string, unknown>;
  return {
    ma: typeof o.ma === "boolean" ? o.ma : DEFAULT_INDICATOR_FLAGS.ma,
    ema: typeof o.ema === "boolean" ? o.ema : DEFAULT_INDICATOR_FLAGS.ema,
    boll: typeof o.boll === "boolean" ? o.boll : DEFAULT_INDICATOR_FLAGS.boll,
    rsi: typeof o.rsi === "boolean" ? o.rsi : DEFAULT_INDICATOR_FLAGS.rsi,
    macd: typeof o.macd === "boolean" ? o.macd : DEFAULT_INDICATOR_FLAGS.macd,
  };
}

/** Effective type for KLine styles. */
export function resolveCandleType(
  settings: { chartType?: ChartCandleType | null },
  resolution: string,
): ChartCandleType {
  if (isChartCandleType(settings.chartType)) return settings.chartType;
  return resolution === "T" ? "area" : "candle";
}

export function readChartUiSettings(): ChartUiSettings {
  if (typeof window === "undefined") return { ...DEFAULTS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<ChartUiSettings>;
    return {
      showTradeMarkers:
        typeof parsed.showTradeMarkers === "boolean"
          ? parsed.showTradeMarkers
          : DEFAULTS.showTradeMarkers,
      includeExtendedHours:
        typeof parsed.includeExtendedHours === "boolean"
          ? parsed.includeExtendedHours
          : DEFAULTS.includeExtendedHours,
      priceAdjust:
        parsed.priceAdjust === "none" ||
        parsed.priceAdjust === "forward" ||
        parsed.priceAdjust === "backward"
          ? parsed.priceAdjust
          : DEFAULTS.priceAdjust,
      showCorporateEvents:
        typeof parsed.showCorporateEvents === "boolean"
          ? parsed.showCorporateEvents
          : DEFAULTS.showCorporateEvents,
      showDrawingTools:
        typeof parsed.showDrawingTools === "boolean"
          ? parsed.showDrawingTools
          : DEFAULTS.showDrawingTools,
      indicators: parseIndicators(parsed.indicators),
      chartType: isChartCandleType(parsed.chartType)
        ? parsed.chartType
        : undefined,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeChartUiSettings(next: ChartUiSettings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
