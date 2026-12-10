"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { KLineData } from "klinecharts";
import type { OhlcvBar } from "@/lib/types";
import { usePreference } from "@/components/providers/preference-provider";
import type { DrawingTool } from "@/components/charts/chart-drawing-icons";
import { isLiveDrawingTool } from "@/components/charts/chart-drawing-live";
import {
  CandleChartOverlays,
  type IndicatorFlags,
} from "@/components/charts/candle-chart-overlays";
import { useChartDrawingChrome } from "@/components/charts/use-chart-drawing-chrome";
import type { UserDrawingChart } from "@/components/charts/chart-user-drawing";
import { syncCandleIndicators } from "@/components/charts/candle-chart-indicators";
import { createCandleGetBars } from "@/components/charts/candle-chart-data-loader";
import { useCandleChartRestSync } from "@/components/charts/use-candle-chart-rest-sync";
import { createChartFormatDate } from "@/components/charts/candle-chart-date-format";
import {
  chartGroupSign,
  createChartThousandsFormat,
} from "@/components/charts/candle-chart-number-format";
import {
  buildChartStyles,
  candleChartPlotClass,
  candleChartShellClass,
  FILL_PARENT_CHART_LAYOUT,
  periodFromResolution,
} from "@/components/charts/candle-chart-styles";
import { applyChartYAxisOverride } from "@/components/charts/candle-chart-y-axis";
import {
  axisChromeFromSettings,
  DEFAULT_CHART_UI_SETTINGS,
  readChartUiSettings,
  resolveCandleType,
  writeChartUiSettings,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import { notifyChartSettingsChanged } from "@/components/charts/chart-settings-events";
import {
  captureChartAction,
  chartScreenshotFilename,
  type ChartCaptureMode,
} from "@/components/charts/candle-chart-screenshot";
import {
  buildScreenshotQuote,
  type QuoteHeaderLabels,
} from "@/components/charts/candle-chart-screenshot-quote";
import {
  ensurePaperFillOverlay,
  syncTradeMarkers,
  USER_DRAWINGS_GROUP,
  type ChartTradeMarker,
} from "@/components/charts/candle-chart-trade-markers";
import {
  ensureCorporateEventOverlay,
  syncCorporateEvents,
  type ChartCorporateMarker,
} from "@/components/charts/candle-chart-corporate-events";
import {
  CorporateActionPopup,
  type CorporatePopupState,
} from "@/components/charts/candle-chart-corporate-popup";
import { useCandleChartBrand } from "@/components/charts/use-candle-chart-brand";
import {
  liveBarHistoryGap,
  quoteToLiveBar,
  type LastBar,
} from "@/components/charts/candle-chart-live-tick";
import {
  createLiveBarPaintCoalesce,
  type LiveBarPaintCoalesce,
} from "@/components/charts/live-bar-paint-coalesce";
import { useQuoteChannels } from "@/hooks/use-quote-socket";
import { useQuoteDisplayClockMode } from "@/hooks/use-quote-display-clock-mode";
import type { ServerMessage } from "@/lib/market/stream/protocol";
import { isAssetSessionOpen } from "@/lib/market/session";
import { resolveChartTimeZone } from "@/lib/quote-display-clock";
import type { AssetType, CandleResolution, Quote } from "@/lib/types";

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

type KLineChartsModule = typeof import("klinecharts");
type ChartInstance = NonNullable<ReturnType<KLineChartsModule["init"]>>;

/**
 * Y-axis / last-price badge precision: 2 decimals for normal prices (≥ 1),
 * 6 for sub-1 instruments (low-price crypto) so ticks don't collapse to 0.00.
 */
function resolvePricePrecision(bars: OhlcvBar[]): number {
  for (let i = bars.length - 1; i >= 0; i--) {
    const close = Number(bars[i]?.close);
    if (Number.isFinite(close) && close > 0) {
      return close >= 1 ? 2 : 6;
    }
  }
  return 2;
}

type CandleChartProps = {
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
  onFullscreenChange?: (fullscreen: boolean) => void;
};

export const CandleChart = forwardRef<CandleChartHandle, CandleChartProps>(
  function CandleChart(
    {
      bars,
      flags,
      onFlagToggle,
      indicatorsLabel,
      showFloatingIndicators = true,
      showFloatingChrome = true,
      /** False forces hide (desk / multi-chart). True/omit follows settings. */
      showDrawingTools: showDrawingToolsProp = true,
      resetKey,
      resolution = "D",
      symbol = "",
      assetType = "stock",
      quoteRef,
      quoteHeaderLabels,
      liveTicks,
      onHistoryGap,
      onLoadMore,
      loadingMore = false,
      hasMore = true,
      fillParent = false,
      tradeMarkers = [],
      corporateEvents = [],
      reloadKey,
      chartSettings = DEFAULT_CHART_UI_SETTINGS,
      onFullscreenChange,
    },
    ref,
  ) {
  const chartType = resolveCandleType(chartSettings, resolution);
  /** Prop allows strip; settings gate visibility (default off). */
  const showDrawingTools =
    showDrawingToolsProp && chartSettings.showDrawingTools;
  /** Heikin rewrites OHLCV — toggling it must reload bars, not only setStyles. */
  const dataShapeKey = chartType === "heikin" ? "heikin" : "raw";
  const shellRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartInstance | null>(null);
  const kcRef = useRef<KLineChartsModule | null>(null);
  const barsRef = useRef(bars);
  /** klinecharts `subscribeBar` callback — writes one bar into the live pane. */
  const liveBarCallbackRef = useRef<((data: KLineData) => void) | null>(null);
  /** rAF latest-wins gate in front of subscribeBar (hidden tab defers paint). */
  const livePaintRef = useRef<LiveBarPaintCoalesce | null>(null);
  /** Previous cumulative quote volume — used to derive per-bar volume delta. */
  const lastTickVolumeRef = useRef<number | null>(null);
  const hasMoreRef = useRef(hasMore);
  /** Throttle REST backfill when live ticks skip completed minutes. */
  const historyGapAtRef = useRef(0);
  const onHistoryGapRef = useRef(onHistoryGap);
  onHistoryGapRef.current = onHistoryGap;
  const onLoadMoreRef = useRef(onLoadMore);
  const flagsRef = useRef(flags);
  const tradeMarkersRef = useRef(tradeMarkers);
  const corporateEventsRef = useRef(corporateEvents);
  const [corpPopup, setCorpPopup] = useState<CorporatePopupState | null>(null);
  const corpPopupActiveRef = useRef<string | null>(null);
  const indicatorIdsRef = useRef<Record<string, string | null>>({});
  const [drawingTool, setDrawingTool] = useState<DrawingTool>("none");
  const drawingToolRef = useRef<DrawingTool>(drawingTool);
  drawingToolRef.current = drawingTool;
  const [ready, setReady] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const chartSettingsRef = useRef(chartSettings);
  chartSettingsRef.current = chartSettings;
  const chartTypeRef = useRef(chartType);
  chartTypeRef.current = chartType;
  const showDrawingToolsRef = useRef(showDrawingTools);
  showDrawingToolsRef.current = showDrawingTools;
  const startDrawingRef = useRef<(tool: DrawingTool) => void>(() => {});
  useEffect(() => {
    if (!showDrawingTools) setDrawingTool("none");
  }, [showDrawingTools]);
  const [liveSession, setLiveSession] = useState(() =>
    isAssetSessionOpen(assetType),
  );
  const { changeColorScheme } = usePreference();
  const {
    locale,
    resolvedTheme,
    domainRef,
    brandRef,
    taglineRef,
    logoSrcRef,
    tipLabelsRef,
  } = useCandleChartBrand();
  const clockMode = useQuoteDisplayClockMode();
  const chartTimeZone = useMemo(
    () => resolveChartTimeZone(assetType, clockMode),
    [assetType, clockMode],
  );
  const resolutionRef = useRef(resolution);
  resolutionRef.current = resolution;
  /** Drive axis/tooltip dates from our resolution — not chart.getPeriod(). */
  const chartFormatDate = useCallback(
    () =>
      createChartFormatDate(locale, () =>
        periodFromResolution(resolutionRef.current).type,
      ),
    [locale],
  );
  const quoteHeaderLabelsRef = useRef(quoteHeaderLabels);
  quoteHeaderLabelsRef.current = quoteHeaderLabels;

  barsRef.current = bars;
  hasMoreRef.current = hasMore;
  onLoadMoreRef.current = onLoadMore;
  flagsRef.current = flags;
  tradeMarkersRef.current = tradeMarkers;
  corporateEventsRef.current = corporateEvents;

  // Corporate-action detail lookup for the hovered bar's tooltip. Markers are
  // snapped to bar timestamps, so an exact ms match is sufficient.
  const corporateDetailFor = useCallback((timestampMs: number) => {
    const hit = corporateEventsRef.current.find(
      (m) => m.timeMs === timestampMs,
    );
    return hit?.detail ?? null;
  }, []);
  const corporateDetailForRef = useRef(corporateDetailFor);
  corporateDetailForRef.current = corporateDetailFor;

  useEffect(() => {
    const tick = () => setLiveSession(isAssetSessionOpen(assetType));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [assetType]);

  const syncIndicators = useCallback((chart: ChartInstance) => {
    syncCandleIndicators(chart, flagsRef.current, indicatorIdsRef.current);
  }, []);

  useEffect(() => {
    const onUserIndicatorsChanged = () => {
      const KC = kcRef.current;
      const chart = chartRef.current;
      if (!KC || !chart) return;
      void import("@/components/charts/chart-user-indicator-register").then(
        ({ ensureUserIndicators, resetUserIndicatorRegistry }) => {
          resetUserIndicatorRegistry();
          ensureUserIndicators(KC.registerIndicator);
          syncIndicators(chart);
        },
      );
    };
    const onUserIndicatorCacheReady = () => {
      const chart = chartRef.current;
      if (!chart) return;
      // Drop mounted user overlays so sync recreates them and hits Worker cache.
      const ids = indicatorIdsRef.current;
      for (const key of Object.keys(ids)) {
        if (!key.startsWith("user_") || !ids[key]) continue;
        chart.removeIndicator({ id: ids[key]! });
        ids[key] = null;
      }
      syncIndicators(chart);
    };
    window.addEventListener(
      "qstock:user-indicators-changed",
      onUserIndicatorsChanged,
    );
    window.addEventListener(
      "qstock:user-indicator-cache-ready",
      onUserIndicatorCacheReady,
    );
    return () => {
      window.removeEventListener(
        "qstock:user-indicator-cache-ready",
        onUserIndicatorCacheReady,
      );
      window.removeEventListener(
        "qstock:user-indicators-changed",
        onUserIndicatorsChanged,
      );
    };
  }, [syncIndicators]);

  // Init chart (client-only dynamic import)
  useEffect(() => {
    let disposed = false;
    const el = containerRef.current;
    if (!el) return;

    void Promise.all([
      import("klinecharts"),
      import("@/components/charts/chart-custom-indicators"),
      import("@/components/charts/chart-user-indicator-register"),
    ]).then(([KC, customInd, userInd]) => {
      if (disposed || !containerRef.current) return;
      kcRef.current = KC;
      ensurePaperFillOverlay(KC.registerOverlay);
      ensureCorporateEventOverlay(KC.registerOverlay);
      customInd.ensureCustomIndicators(KC.registerIndicator);
      userInd.ensureUserIndicators(KC.registerIndicator);
      // Shape overlays (rect/arrow) register on first drawing use — see startDrawing.
      const axisChrome = axisChromeFromSettings(chartSettingsRef.current);
      const chart = KC.init(containerRef.current, {
        styles: buildChartStyles(tipLabelsRef.current, resolution, {
          liveSession: isAssetSessionOpen(assetType),
          flushEdge: fillParent,
          chartType: resolveCandleType(chartSettingsRef.current, resolution),
          noDrawingStrip: !showDrawingToolsRef.current,
          corporateDetailFor: (ts) => corporateDetailForRef.current(ts),
          axis: axisChrome,
        }) as never,
        // Default exchange zone; footer clock toggle flips to local via setTimezone.
        timezone: resolveChartTimeZone(assetType, clockMode),
        // Locale-aware axis/tooltip dates (e.g. MM/DD/YYYY for English).
        formatter: { formatDate: chartFormatDate() },
        // Locale-aware price grouping/decimal (e.g. 1.234,56 for German).
        thousandsSeparator: {
          sign: chartGroupSign(locale),
          format: createChartThousandsFormat(locale),
        },
        ...(fillParent ? { layout: FILL_PARENT_CHART_LAYOUT } : {}),
      });
      if (!chart) return;
      chartRef.current = chart;
      applyChartYAxisOverride(chart as never, {
        fillParent,
        reverse: axisChrome.yAxisReverse,
        leftScale: axisChrome.yAxisLeftScale,
        rightScale: axisChrome.yAxisRightScale,
      });

      chart.setDataLoader({
        getBars: createCandleGetBars({
          barsRef,
          hasMoreRef,
          onLoadMoreRef,
          chartTypeRef,
        }),
        subscribeBar: ({ callback }) => {
          liveBarCallbackRef.current = callback;
        },
        unsubscribeBar: () => {
          liveBarCallbackRef.current = null;
        },
      });

      chart.setSymbol({
        ticker: symbol || "SYMBOL",
        pricePrecision: resolvePricePrecision(barsRef.current),
        volumePrecision: 2,
      });
      chart.setPeriod(periodFromResolution(resolution));
      syncIndicators(chart);
      setReady(true);
    });

    return () => {
      disposed = true;
      setReady(false);
      if (chartRef.current && kcRef.current) {
        kcRef.current.dispose(chartRef.current);
      }
      chartRef.current = null;
      indicatorIdsRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remount on resetKey
  }, [resetKey]);

  /**
   * Live tick → last bar. Only the primary symbol chart opts in; desk / multi
   * panes stay REST-driven. The callback comes from klinecharts and paints
   * directly on the canvas — no React state, no chart remount per print.
   * Paints go through rAF latest-wins coalesce (hidden tab defers).
   */
  const liveTickEnabled = Boolean(liveTicks?.enabled && symbol);
  const liveChannels = useMemo(
    () =>
      liveTickEnabled
        ? [{ type: "symbol" as const, assetType, symbol }]
        : null,
    [liveTickEnabled, assetType, symbol],
  );

  useEffect(() => {
    const coalesce = createLiveBarPaintCoalesce({
      apply: (bar) => {
        liveBarCallbackRef.current?.(bar as KLineData);
      },
    });
    livePaintRef.current = coalesce;
    const onVis = () => {
      coalesce.setVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      coalesce.cancel();
      if (livePaintRef.current === coalesce) livePaintRef.current = null;
    };
  }, []);

  // Reset the volume baseline whenever the series identity changes — a stale
  // cumulative value from the previous symbol would poison the first delta.
  useEffect(() => {
    lastTickVolumeRef.current = null;
    livePaintRef.current?.cancel();
  }, [symbol, assetType, resolution, resetKey]);

  const onLiveQuote = useCallback(
    (msg: ServerMessage) => {
      if (msg.op !== "quote") return;
      const quote = msg.quote;
      if (
        !quote ||
        !(quote.price > 0) ||
        quote.symbol.toUpperCase() !== symbol.toUpperCase() ||
        quote.assetType !== assetType
      ) {
        return;
      }
      if (!liveBarCallbackRef.current) return;
      const last = chartRef.current?.getDataList?.().at(-1) ?? null;
      const lastBar: LastBar | null = last
        ? {
            timestamp: Number(last.timestamp) || 0,
            open: Number(last.open),
            high: Number(last.high),
            low: Number(last.low),
            close: Number(last.close),
            volume: Number(last.volume) || 0,
          }
        : null;
      const quoteTs =
        Number.isFinite(quote.timestamp) && quote.timestamp > 0
          ? quote.timestamp
          : Date.now() / 1000;
      if (
        liveBarHistoryGap(
          lastBar,
          quoteTs,
          resolution as CandleResolution,
        )
      ) {
        const now = Date.now();
        if (now - historyGapAtRef.current > 20_000) {
          historyGapAtRef.current = now;
          onHistoryGapRef.current?.();
        }
      }
      const update = quoteToLiveBar(
        quote,
        {
          resolution: resolution as CandleResolution,
          assetType,
          includeExtendedHours: Boolean(liveTicks?.includeExtendedHours),
        },
        lastBar,
        lastTickVolumeRef.current,
      );
      if (!update) return;
      lastTickVolumeRef.current = update.nextVolume;
      const paint = livePaintRef.current;
      if (paint) paint.push(update.bar);
      else liveBarCallbackRef.current(update.bar);
    },
    [symbol, assetType, resolution, liveTicks?.includeExtendedHours],
  );

  useQuoteChannels(liveChannels, onLiveQuote);

  // Locale / display-clock: re-apply timezone + formatters without remounting.
  useEffect(() => {
    if (!ready || !chartRef.current) return;
    chartRef.current.setTimezone(chartTimeZone);
    chartRef.current.setFormatter?.({
      formatDate: chartFormatDate(),
    });
    chartRef.current.setThousandsSeparator?.({
      sign: chartGroupSign(locale),
      format: createChartThousandsFormat(locale),
    });
  }, [locale, chartTimeZone, ready, chartFormatDate]);

  // Period / symbol change: setPeriod reloads via dataLoader (barsRef is current).
  // Also re-fire when bars go from empty → data without remounting the chart.
  const hasBars = bars.length > 0;
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    chart.setSymbol({
      ticker: symbol || "SYMBOL",
      pricePrecision: resolvePricePrecision(barsRef.current),
      volumePrecision: 2,
    });
    chart.setPeriod(periodFromResolution(resolution));
    // setPeriod rebuilds panes — re-pin fills so period switches keep markers.
    syncTradeMarkers(
      chart,
      chartSettingsRef.current.showTradeMarkers
        ? tradeMarkersRef.current
        : [],
    );
    syncCorporateEvents(chart, corporateEventsRef.current);
  }, [hasBars, ready, symbol, resolution]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    syncIndicators(chart);
  }, [flags, ready, syncIndicators]);

  const axisChrome = axisChromeFromSettings(chartSettings);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    chart.setStyles(
      buildChartStyles(tipLabelsRef.current, resolution, {
        liveSession,
        flushEdge: fillParent,
        chartType,
        noDrawingStrip: !showDrawingTools,
        corporateDetailFor: (ts) => corporateDetailForRef.current(ts),
        axis: axisChrome,
      }) as never,
    );
    applyChartYAxisOverride(chart as never, {
      fillParent,
      reverse: axisChrome.yAxisReverse,
      leftScale: axisChrome.yAxisLeftScale,
      rightScale: axisChrome.yAxisRightScale,
    });
    // tipLabelsRef is a stable ref; axisChrome fields listed intentionally
    // (avoid re-setStyles on new chrome object identity each render).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [
    changeColorScheme,
    resolvedTheme,
    ready,
    locale,
    resolution,
    liveSession,
    fillParent,
    chartType,
    showDrawingTools,
    axisChrome.yAxisReverse,
    axisChrome.yAxisLeftScale,
    axisChrome.yAxisRightScale,
    axisChrome.showLastPriceLine,
    axisChrome.showLastPriceLabel,
    axisChrome.showYAxisTickLabels,
    axisChrome.yAxisBorderColor,
    axisChrome.crosshairColor,
    axisChrome.crosshairSize,
    axisChrome.crosshairStyle,
    axisChrome.showIndicatorLastValue,
  ]);

  // Heikin rewrites bar OHLC — reload via setPeriod when entering/leaving it.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    chart.setPeriod(periodFromResolution(resolution));
    syncTradeMarkers(
      chart,
      chartSettingsRef.current.showTradeMarkers
        ? tradeMarkersRef.current
        : [],
    );
    syncCorporateEvents(chart, corporateEventsRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only data-shape toggles
  }, [dataShapeKey, ready]);

  // reloadKey = data-identity changed (e.g. price adjust) — same bar count,
  // different values: force the dataLoader to re-read barsRef.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready || reloadKey == null) return;
    chart.setSymbol({
      ticker: symbol || "SYMBOL",
      pricePrecision: resolvePricePrecision(barsRef.current),
      volumePrecision: 2,
    });
    chart.setPeriod(periodFromResolution(resolution));
    syncTradeMarkers(
      chart,
      chartSettingsRef.current.showTradeMarkers
        ? tradeMarkersRef.current
        : [],
    );
    syncCorporateEvents(chart, corporateEventsRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reloadKey is the trigger
  }, [reloadKey, ready]);

  useCandleChartRestSync({
    chartRef,
    ready,
    bars,
    symbol,
    resolution,
    resolvePricePrecision,
    reloadOverlays: (chart) => {
      syncTradeMarkers(
        chart as ChartInstance,
        chartSettingsRef.current.showTradeMarkers
          ? tradeMarkersRef.current
          : [],
      );
      syncCorporateEvents(
        chart as ChartInstance,
        corporateEventsRef.current,
      );
    },
  });

  const tradeMarkersKey = useMemo(
    () =>
      tradeMarkers
        .map((m) => `${m.id}:${m.timeMs}:${m.price}:${m.side}`)
        .join("|"),
    [tradeMarkers],
  );
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    const marks = chartSettings.showTradeMarkers
      ? tradeMarkersRef.current
      : [];
    syncTradeMarkers(chart, marks);
    // `bars.length` is intentionally omitted: load-more appends older bars and
    // never moves an existing marker's snapped time, and the content key above
    // already covers real marker changes. Including it forced a full overlay
    // tear-down/rebuild on every history page — a scroll stutter source.
  }, [
    ready,
    tradeMarkersKey,
    changeColorScheme,
    chartType,
    resolution,
    symbol,
    chartSettings.showTradeMarkers,
  ]);

  const corporateEventsKey = useMemo(
    () =>
      corporateEvents
        .map((m) => `${m.id}:${m.timeMs}:${m.letter}:${m.detail}`)
        .join("|"),
    [corporateEvents],
  );
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    syncCorporateEvents(chart, corporateEventsRef.current, corpPopupActiveRef.current);
    // `bars.length` omitted for the same reason as trade markers: history
    // load-more doesn't move existing event timestamps; the content key covers
    // real changes. Avoids rebuilding up to 60 axis overlays per page load.
  }, [ready, corporateEventsKey, resolution, symbol]);

  // Futu-style corporate-action popup: hovering an X-axis gold coin shows a
  // card with every action clustered around that date. X-axis overlay figures
  // can't reliably receive mouse events, so hit-test markers in DOM space.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !ready) return;
    const HIT_PX = 10; // horizontal tolerance around a coin
    const CLUSTER_MS = 5 * 24 * 3600 * 1000; // group actions within ~5 days

    /**
     * X-axis widget hardcodes `ew-resize` on its container. Toggle a CSS
     * data attr so `cursor: pointer !important` wins while over a coin.
     */
    const setCorpCursor = (on: boolean) => {
      if (on) el.dataset.corpHover = "true";
      else delete el.dataset.corpHover;
    };

    const clear = () => {
      setCorpCursor(false);
      if (corpPopupActiveRef.current === null) return;
      corpPopupActiveRef.current = null;
      setCorpPopup(null);
      const chart = chartRef.current;
      if (chart) syncCorporateEvents(chart, corporateEventsRef.current, null);
    };
    const onMove = (ev: MouseEvent) => {
      const chart = chartRef.current;
      if (!chart || !corporateEventsRef.current.length) {
        clear();
        return;
      }
      const rect = el.getBoundingClientRect();
      // Coins sit on the X axis strip — the bottom ~28px of the plot.
      const localY = ev.clientY - rect.top;
      if (localY < rect.height - 28) {
        clear();
        return;
      }
      const localX = ev.clientX - rect.left;
      let hit: ChartCorporateMarker | null = null;
      let hitX = 0;
      let best = HIT_PX;
      for (const m of corporateEventsRef.current) {
        const px = chart.convertToPixel?.({ timestamp: m.timeMs }) as
          | { x?: number }
          | undefined;
        if (typeof px?.x !== "number" || !Number.isFinite(px.x)) continue;
        const d = Math.abs(px.x - localX);
        if (d < best) {
          best = d;
          hit = m;
          hitX = px.x;
        }
      }
      if (!hit) {
        clear();
        return;
      }
      setCorpCursor(true);
      const cluster = corporateEventsRef.current
        .filter((m) => Math.abs(m.timeMs - hit!.timeMs) <= CLUSTER_MS)
        .sort((a, b) => a.timeMs - b.timeMs)
        .map((m) => ({
          id: m.id,
          dateText: m.dateText,
          actionText: m.actionText,
        }));
      const changed = corpPopupActiveRef.current !== hit.id;
      corpPopupActiveRef.current = hit.id;
      if (changed) syncCorporateEvents(chart, corporateEventsRef.current, hit.id);
      const shellLeft = shellRef.current?.getBoundingClientRect().left ?? rect.left;
      setCorpPopup({
        left: rect.left - shellLeft + hitX,
        rows: cluster,
        activeId: hit.id,
      });
    };
    const onLeave = clear;
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      setCorpCursor(false);
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
    // No `bars.length`: onMove converts pixels live from the current chart,
    // so history load-more doesn't need a listener rebind. The content key
    // already covers marker changes.
  }, [ready, corporateEventsKey]);

  useEffect(() => {
    function onFsChange() {
      const active = document.fullscreenElement === shellRef.current;
      setFullscreen(active);
      onFullscreenChange?.(active);
      requestAnimationFrame(() => {
        chartRef.current?.resize();
      });
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [onFullscreenChange]);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell || typeof ResizeObserver === "undefined") return;
    // Coalesce resize: watchlist/rail open toggles fire many RO ticks; trailing
    // debounce + longer delay while shell[data-resizing] cuts chart jitter.
    let timer = 0;
    const ro = new ResizeObserver(() => {
      const settling =
        document.documentElement.classList.contains("aw-rail-resizing") ||
        Boolean(shell.closest(".aw-symbol-shell[data-resizing='true']"));
      const delay = settling ? 160 : 48;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = 0;
        chartRef.current?.resize();
      }, delay);
    });
    ro.observe(shell);
    return () => {
      ro.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [ready]);

  // Flex parents can lay out after KC.init — kick resize once height is real.
  useEffect(() => {
    if (!ready) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      chartRef.current?.resize();
      raf2 = requestAnimationFrame(() => chartRef.current?.resize());
    });
    return () => { cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [ready, resetKey]);

  const toggleFullscreen = async () => {
    const shell = shellRef.current;
    if (!shell) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.requestFullscreen();
    } catch {
      /* browser may block without gesture / support */
    }
  };

  const {
    startUserDrawing,
    clearChrome: clearDrawingChrome,
    chrome: drawingChrome,
  } = useChartDrawingChrome(
    chartRef as RefObject<UserDrawingChart | null>,
    containerRef,
    {
      getMagnet: () => chartSettingsRef.current.drawingMagnet,
      getContinuous: () => chartSettingsRef.current.drawingContinuous,
      getActiveTool: () => drawingToolRef.current,
      getDrawingToolsOpen: () => showDrawingToolsRef.current,
      onContinueTool: (tool) => startDrawingRef.current(tool),
    },
  );

  const startDrawing = (tool: DrawingTool) => {
    setDrawingTool(tool);
    if (tool === "none" || !isLiveDrawingTool(tool)) return;
    const KC = kcRef.current;
    const run = () => startUserDrawing(tool);
    if (!KC) {
      run();
      return;
    }
    // Lazy + scoped: only the pack this tool needs (keeps cold chart thin).
    void import("@/components/charts/chart-drawing-overlay-ensure")
      .then(({ ensureOverlaysForDrawingTool }) =>
        ensureOverlaysForDrawingTool(tool, KC.registerOverlay),
      )
      .then(() => run())
      .catch(() => run());
  };
  startDrawingRef.current = startDrawing;

  const clearDrawings = () => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.removeOverlay({ groupId: USER_DRAWINGS_GROUP });
    setDrawingTool("none");
    clearDrawingChrome();
    syncTradeMarkers(
      chart,
      chartSettingsRef.current.showTradeMarkers ? tradeMarkersRef.current : [],
    );
  };

  const patchDrawingMode = (partial: {
    drawingMagnet?: boolean;
    drawingContinuous?: boolean;
  }) => {
    const next = { ...readChartUiSettings(), ...partial };
    writeChartUiSettings(next);
    queueMicrotask(() => notifyChartSettingsChanged());
  };

  const captureScreenshot = (mode: ChartCaptureMode = "download") => {
    const chart = chartRef.current;
    if (!chart) return Promise.resolve("failed" as const);
    const currentQuote = quoteRef?.current;
    const currentLabels = quoteHeaderLabelsRef.current;
    const screenshotQuote =
      currentQuote && currentLabels
        ? buildScreenshotQuote(
            currentQuote,
            symbol,
            assetType,
            locale,
            currentLabels,
            liveSession,
          )
        : undefined;
    return captureChartAction(mode, {
      chart,
      labels: tipLabelsRef.current,
      resolution,
      liveSession,
      flushEdge: fillParent,
      chartType: resolveCandleType(chartSettingsRef.current, resolution),
      domain: domainRef.current,
      brand: brandRef.current,
      tagline: taglineRef.current,
      logoSrc: logoSrcRef.current,
      filename: chartScreenshotFilename(symbol || "chart"),
      quote: screenshotQuote,
    });
  };

  const barCloseAtClientX = (clientX: number): number | null => {
    const chart = chartRef.current;
    const el = containerRef.current;
    if (!chart || !el) return null;
    const localX = clientX - el.getBoundingClientRect().left;
    try {
      const raw = chart.convertFromPixel([{ x: localX }]) as
        | { dataIndex?: number }
        | Array<{ dataIndex?: number }>
        | null
        | undefined;
      const point = Array.isArray(raw) ? raw[0] : raw;
      const idx = point?.dataIndex;
      if (typeof idx !== "number" || !Number.isFinite(idx)) return null;
      const list = chart.getDataList?.() as
        | Array<{ close?: number }>
        | undefined;
      const close = Number(list?.[idx]?.close);
      return close > 0 ? close : null;
    } catch {
      return null;
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      toggleFullscreen: () => void toggleFullscreen(),
      captureScreenshot,
      clearDrawings,
      barCloseAtClientX,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable imperative API
    [symbol, resolution],
  );

  return (
    <div
      ref={shellRef}
      className={candleChartShellClass(fullscreen, fillParent)}
    >
      <CandleChartOverlays
        drawingTool={drawingTool}
        onStartDrawing={startDrawing}
        onClearDrawings={clearDrawings}
        fullscreen={fullscreen}
        onToggleFullscreen={() => void toggleFullscreen()}
        flags={flags}
        onFlagToggle={onFlagToggle}
        showFloatingIndicators={showFloatingIndicators}
        showFloatingChrome={showFloatingChrome}
        showDrawingTools={showDrawingTools}
        indicatorsLabel={indicatorsLabel}
        loadingMore={loadingMore}
        magnet={chartSettings.drawingMagnet}
        continuous={chartSettings.drawingContinuous}
        onMagnetChange={(next) => patchDrawingMode({ drawingMagnet: next })}
        onContinuousChange={(next) =>
          patchDrawingMode({ drawingContinuous: next })
        }
      />

      <div
        ref={containerRef}
        className={candleChartPlotClass(fullscreen, fillParent)}
      />

      {corpPopup && (
        <CorporateActionPopup
          popup={corpPopup}
          title={tipLabelsRef.current.corporateActionInfo}
          shellWidth={shellRef.current?.clientWidth ?? 0}
        />
      )}

      {drawingChrome}
    </div>
  );
  },
);
