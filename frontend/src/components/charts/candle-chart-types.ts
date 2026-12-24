import type { DrawingTool } from "@/components/charts/drawing/chart-drawing-icons";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import type { ChartCaptureMode } from "@/components/charts/candle-chart-screenshot";
import type { QuoteHeaderLabels } from "@/components/charts/candle-chart-screenshot-quote";
import type { ChartTradeMarker } from "@/components/charts/candle-chart-trade-markers";
import type { ChartCorporateMarker } from "@/components/charts/candle-chart-corporate-events";
import type { ChartUiSettings } from "@/components/charts/candle-chart-settings";
import type { ChartRegion } from "@/components/charts/chart-region-select";
import type { AssetType, OhlcvBar, Quote } from "@/lib/types";

export type { DrawingTool, IndicatorFlags, ChartTradeMarker, QuoteHeaderLabels, ChartCorporateMarker };

export type CandleChartHandle = {
  toggleFullscreen: () => void;
  captureScreenshot: (
    mode?: ChartCaptureMode,
  ) => void | Promise<"ok" | "unsupported" | "failed">;
  clearDrawings: () => void;
  /** Nearest candle close under a viewport X (for chart context → limit ticket). */
  barCloseAtClientX: (clientX: number) => number | null;
};

export type KLineChartsModule = typeof import("klinecharts");
export type ChartInstance = NonNullable<ReturnType<KLineChartsModule["init"]>>;

export type CandleChartProps = {
  bars: OhlcvBar[];
  /** @deprecated KLineChart computes indicators internally */
  indicators?: unknown;
  flags: IndicatorFlags;
  onFlagToggle?: (key: string) => void;
  indicatorsLabel?: string;
  /** False when a parent toolbar already lists MA/MACD/… */
  showFloatingIndicators?: boolean;
  /** False when parent toolbar owns settings / fullscreen / screenshot. */
  showFloatingChrome?: boolean;
  /** False for multi-chart / read-only panes (no left drawing strip). */
  showDrawingTools?: boolean;
  resetKey?: string;
  resolution?: string;
  symbol?: string;
  assetType?: AssetType;
  /**
   * Stable ref holding the latest quote for the exported PNG header. Passed as
   * a ref (not a value) so live quote ticks never re-render the chart tree.
   */
  quoteRef?: { current: Quote | null | undefined };
  /** Localized labels for the exported quote header (locale-stable). */
  quoteHeaderLabels?: QuoteHeaderLabels;
  /**
   * Subscribe to quote WS ticks and merge the newest print into the last bar
   * via klinecharts `dataLoader.subscribeBar`. Enable only on the primary
   * symbol chart (desk/multi panes stay REST-driven).
   */
  liveTicks?: { enabled: boolean; includeExtendedHours: boolean };
  /**
   * Live tick jumped more than one bar ahead of REST history — refetch
   * `/api/candles` so completed minutes between last bar and now are filled.
   */
  onHistoryGap?: () => void;
  onLoadMore?: (earliestTime: number) => Promise<OhlcvBar[] | void> | void;
  loadingMore?: boolean;
  hasMore?: boolean;
  /** Fill a flex parent instead of fixed 360/520/620 heights. */
  fillParent?: boolean;
  /** Paper fills — buy/sell annotations on the candle pane. */
  tradeMarkers?: ChartTradeMarker[];
  /** Corporate actions — split / reverse-split / ex-dividend flags. */
  corporateEvents?: ChartCorporateMarker[];
  /**
   * Data-identity trigger — bump to force the dataLoader to re-read bars
   * (e.g. price-adjust toggle changes bar values without changing count).
   */
  reloadKey?: string;
  chartSettings?: ChartUiSettings;
  /** Floating zoom / pan / reset controls in the middle of the plot. */
  showViewControls?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
  /** Ask: drag a time region on the plot. */
  regionSelectActive?: boolean;
  onRegionSelectConfirm?: (region: ChartRegion) => void;
  onRegionSelectCancel?: () => void;
  regionSelectHint?: string;
  regionSelectCancelLabel?: string;
};
