/** Persisted chart UI prefs (client-only). */

import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";

const STORAGE_KEY = "qstock.chartSettings.v2";
/** v1 auto-saved showViewControls=true; migrate everything else, reset that flag. */
const LEGACY_STORAGE_KEY = "qstock.chartSettings.v1";

export type ChartCandleType =
  | "candle"
  | "candle_stroke"
  | "ohlc"
  | "high_low"
  | "column"
  | "line"
  | "line_markers"
  | "heikin"
  | "area"
  | "baseline";

export type ChartPriceAdjust = "none" | "forward" | "backward";

export type ChartCrosshairStyle = "solid" | "dashed";

/** Price axis value mapping — klinecharts yAxis `name`. */
export type ChartYAxisScale = "normal" | "percentage";

/** Per-side scale: absolute, %, or hidden. */
export type ChartYAxisSideScale = ChartYAxisScale | "off";

/** @deprecated Kept for localStorage migration only. */
export type ChartYAxisSide = "right" | "left" | "both";

/** Empty string = follow theme token at paint time. */
export type ChartThemeColor = string;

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
  /** Snap drawing points to nearby OHLC (weak magnet). */
  drawingMagnet: boolean;
  /** After finishing a stroke, start another of the same tool. */
  drawingContinuous: boolean;
  /** Center domain watermark on the live chart plot. */
  showWatermark: boolean;
  /**
   * Floating zoom / pan / reset strip on the individual symbol chart.
   * Off by default — enable in chart settings when needed.
   */
  showViewControls: boolean;
  /** Overlay / sub-pane indicators. */
  indicators: IndicatorFlags;
  /**
   * Explicit chart style. When omitted, resolve by resolution
   * (intraday timeline → area, else candle).
   */
  chartType?: ChartCandleType;

  /** Flip the price axis (high at bottom). */
  yAxisReverse: boolean;
  /** Left price axis scale (off = hidden). */
  yAxisLeftScale: ChartYAxisSideScale;
  /** Right price axis scale (off = hidden). At least one side stays on. */
  yAxisRightScale: ChartYAxisSideScale;
  /** Horizontal last-price mark line. */
  showLastPriceLine: boolean;
  /** Last-price badge on the Y axis. */
  showLastPriceLabel: boolean;
  /** Y-axis tick labels. */
  showYAxisTickLabels: boolean;
  /** Y-axis spine color; "" = theme border. */
  yAxisBorderColor: ChartThemeColor;
  /** Crosshair stroke; "" = theme muted. */
  crosshairColor: ChartThemeColor;
  crosshairSize: number;
  crosshairStyle: ChartCrosshairStyle;
  /** Indicator last-value marks on the Y axis. */
  showIndicatorLastValue: boolean;
};

/** Defaults: MA on; other catalog toggles off (VOL is alwaysOn, not stored). */
export const DEFAULT_INDICATOR_FLAGS: IndicatorFlags = {
  ma: true,
};

export const DEFAULT_CHART_UI_SETTINGS: ChartUiSettings = {
  showTradeMarkers: true,
  includeExtendedHours: false,
  priceAdjust: "forward",
  showCorporateEvents: true,
  showDrawingTools: false,
  drawingMagnet: false,
  drawingContinuous: false,
  showWatermark: true,
  showViewControls: false,
  indicators: { ...DEFAULT_INDICATOR_FLAGS },
  yAxisReverse: false,
  yAxisLeftScale: "off",
  yAxisRightScale: "normal",
  showLastPriceLine: true,
  showLastPriceLabel: true,
  showYAxisTickLabels: true,
  yAxisBorderColor: "",
  crosshairColor: "",
  crosshairSize: 1,
  crosshairStyle: "solid",
  showIndicatorLastValue: true,
};

const DEFAULTS = DEFAULT_CHART_UI_SETTINGS;

const CHART_TYPES = new Set<ChartCandleType>([
  "candle",
  "candle_stroke",
  "ohlc",
  "high_low",
  "column",
  "line",
  "line_markers",
  "heikin",
  "area",
  "baseline",
]);

const CROSSHAIR_SIZES = new Set([1, 2, 3, 4]);

export function isChartCandleType(v: unknown): v is ChartCandleType {
  return typeof v === "string" && CHART_TYPES.has(v as ChartCandleType);
}

function parseIndicators(raw: unknown): IndicatorFlags {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_INDICATOR_FLAGS };
  }
  const o = raw as Record<string, unknown>;
  const next: IndicatorFlags = { ...DEFAULT_INDICATOR_FLAGS };
  for (const [key, value] of Object.entries(o)) {
    if (typeof value === "boolean") next[key] = value;
  }
  return next;
}

function parseBool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function parseColor(v: unknown, fallback: string): string {
  return typeof v === "string" ? v : fallback;
}

function parseCrosshairStyle(v: unknown): ChartCrosshairStyle {
  return v === "dashed" ? "dashed" : "solid";
}

function parseYAxisScale(v: unknown): ChartYAxisScale {
  return v === "percentage" ? "percentage" : "normal";
}

function parseYAxisSide(v: unknown): ChartYAxisSide {
  if (v === "left" || v === "both") return v;
  return "right";
}

function parseSideScale(v: unknown): ChartYAxisSideScale | null {
  if (v === "off" || v === "normal" || v === "percentage") return v;
  return null;
}

/** Prefer new per-side keys; fall back to legacy yAxisScale + yAxisSide. */
export function resolveYAxisSideScales(
  parsed: Partial<ChartUiSettings> & Record<string, unknown>,
): { yAxisLeftScale: ChartYAxisSideScale; yAxisRightScale: ChartYAxisSideScale } {
  const hasNew =
    parseSideScale(parsed.yAxisLeftScale) != null ||
    parseSideScale(parsed.yAxisRightScale) != null;
  if (hasNew) {
    const left = parseSideScale(parsed.yAxisLeftScale) ?? DEFAULTS.yAxisLeftScale;
    let right =
      parseSideScale(parsed.yAxisRightScale) ?? DEFAULTS.yAxisRightScale;
    if (left === "off" && right === "off") right = "normal";
    return { yAxisLeftScale: left, yAxisRightScale: right };
  }
  const scale = parseYAxisScale(parsed.yAxisScale);
  const side = parseYAxisSide(parsed.yAxisSide);
  if (side === "left") {
    return { yAxisLeftScale: scale, yAxisRightScale: "off" };
  }
  if (side === "both") {
    return { yAxisLeftScale: scale, yAxisRightScale: scale };
  }
  return { yAxisLeftScale: "off", yAxisRightScale: scale };
}

function parseCrosshairSize(v: unknown): number {
  return typeof v === "number" && CROSSHAIR_SIZES.has(v)
    ? v
    : DEFAULTS.crosshairSize;
}

/** Effective type for KLine styles. */
export function resolveCandleType(
  settings: { chartType?: ChartCandleType | null },
  resolution: string,
): ChartCandleType {
  if (isChartCandleType(settings.chartType)) return settings.chartType;
  return resolution === "T" ? "area" : "candle";
}

/** Axis / crosshair slice used by buildChartStyles. */
export function axisChromeFromSettings(settings: ChartUiSettings) {
  return {
    yAxisReverse: settings.yAxisReverse,
    yAxisLeftScale: settings.yAxisLeftScale,
    yAxisRightScale: settings.yAxisRightScale,
    showLastPriceLine: settings.showLastPriceLine,
    showLastPriceLabel: settings.showLastPriceLabel,
    showYAxisTickLabels: settings.showYAxisTickLabels,
    yAxisBorderColor: settings.yAxisBorderColor,
    crosshairColor: settings.crosshairColor,
    crosshairSize: settings.crosshairSize,
    crosshairStyle: settings.crosshairStyle,
    showIndicatorLastValue: settings.showIndicatorLastValue,
  };
}

export function readChartUiSettings(): ChartUiSettings {
  if (typeof window === "undefined") return { ...DEFAULTS, indicators: { ...DEFAULTS.indicators } };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const legacy = raw == null ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null;
    const source = raw ?? legacy;
    if (!source) {
      return { ...DEFAULTS, indicators: { ...DEFAULTS.indicators } };
    }
    const parsed = JSON.parse(source) as Partial<ChartUiSettings>;
    return {
      showTradeMarkers: parseBool(
        parsed.showTradeMarkers,
        DEFAULTS.showTradeMarkers,
      ),
      includeExtendedHours: parseBool(
        parsed.includeExtendedHours,
        DEFAULTS.includeExtendedHours,
      ),
      priceAdjust:
        parsed.priceAdjust === "none" ||
        parsed.priceAdjust === "forward" ||
        parsed.priceAdjust === "backward"
          ? parsed.priceAdjust
          : DEFAULTS.priceAdjust,
      showCorporateEvents: parseBool(
        parsed.showCorporateEvents,
        DEFAULTS.showCorporateEvents,
      ),
      showDrawingTools: parseBool(
        parsed.showDrawingTools,
        DEFAULTS.showDrawingTools,
      ),
      drawingMagnet: parseBool(parsed.drawingMagnet, DEFAULTS.drawingMagnet),
      drawingContinuous: parseBool(
        parsed.drawingContinuous,
        DEFAULTS.drawingContinuous,
      ),
      showWatermark: parseBool(parsed.showWatermark, DEFAULTS.showWatermark),
      // v1 was written while the strip defaulted to on, so ignore its value
      // once and let the new default (off) win. Users can re-enable in settings.
      showViewControls: parseBool(
        raw == null ? undefined : parsed.showViewControls,
        DEFAULTS.showViewControls,
      ),
      indicators: parseIndicators(parsed.indicators),
      chartType: isChartCandleType(parsed.chartType)
        ? parsed.chartType
        : undefined,
      yAxisReverse: parseBool(parsed.yAxisReverse, DEFAULTS.yAxisReverse),
      ...resolveYAxisSideScales(parsed as Partial<ChartUiSettings> & Record<string, unknown>),
      showLastPriceLine: parseBool(
        parsed.showLastPriceLine,
        DEFAULTS.showLastPriceLine,
      ),
      showLastPriceLabel: parseBool(
        parsed.showLastPriceLabel,
        DEFAULTS.showLastPriceLabel,
      ),
      showYAxisTickLabels: parseBool(
        parsed.showYAxisTickLabels,
        DEFAULTS.showYAxisTickLabels,
      ),
      yAxisBorderColor: parseColor(
        parsed.yAxisBorderColor,
        DEFAULTS.yAxisBorderColor,
      ),
      crosshairColor: parseColor(
        parsed.crosshairColor,
        DEFAULTS.crosshairColor,
      ),
      crosshairSize: parseCrosshairSize(parsed.crosshairSize),
      crosshairStyle: parseCrosshairStyle(parsed.crosshairStyle),
      showIndicatorLastValue: parseBool(
        parsed.showIndicatorLastValue,
        DEFAULTS.showIndicatorLastValue,
      ),
    };
  } catch {
    return { ...DEFAULTS, indicators: { ...DEFAULTS.indicators } };
  }
}

export function writeChartUiSettings(next: ChartUiSettings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
