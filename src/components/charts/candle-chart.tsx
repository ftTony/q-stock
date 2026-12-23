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
import { usePreference } from "@/components/providers/preference-provider";
import type { DrawingTool } from "@/components/charts/drawing/chart-drawing-icons";
import { CandleChartOverlays } from "@/components/charts/candle-chart-overlays";
import { CandleChartViewControls } from "@/components/charts/candle-chart-view-controls";
import { useChartDrawingChrome } from "@/components/charts/hooks/use-chart-drawing-chrome";
import type { UserDrawingChart } from "@/components/charts/drawing/chart-user-drawing";
import {
  syncCandleIndicators,
  type SyncCandleIndicatorsPhase,
} from "@/components/charts/candle-chart-indicators";
import { createChartFormatDate } from "@/components/charts/candle-chart-date-format";
import {
  candleChartPlotClass,
  candleChartShellClass,
  periodFromResolution,
} from "@/components/charts/candle-chart-styles";
import {
  axisChromeFromSettings,
  DEFAULT_CHART_UI_SETTINGS,
  resolveCandleType,
} from "@/components/charts/candle-chart-settings";
import {
  CorporateActionPopup,
  type CorporatePopupState,
} from "@/components/charts/candle-chart-corporate-popup";
import { syncCorporateEvents } from "@/components/charts/candle-chart-corporate-events";
import { syncTradeMarkers } from "@/components/charts/candle-chart-trade-markers";
import { useCandleChartBrand } from "@/components/charts/hooks/use-candle-chart-brand";
import { useCandleChartRestSync } from "@/components/charts/hooks/use-candle-chart-rest-sync";
import { useCandleChartInit } from "@/components/charts/hooks/use-candle-chart-init";
import { useCandleChartLiveTicks } from "@/components/charts/hooks/use-candle-chart-live-ticks";
import { useCandleChartCorporateHover } from "@/components/charts/hooks/use-candle-chart-corporate-hover";
import { useCandleChartMarkerSync } from "@/components/charts/hooks/use-candle-chart-marker-sync";
import { useCandleChartViewSync } from "@/components/charts/hooks/use-candle-chart-view-sync";
import { useCandleChartActions } from "@/components/charts/hooks/use-candle-chart-actions";
import { ChartRegionSelectLayer } from "@/components/charts/chart-region-select-layer";
import { resolvePricePrecision } from "@/components/charts/candle-chart-price-precision";
import type {
  CandleChartHandle,
  CandleChartProps,
  ChartInstance,
  KLineChartsModule,
} from "@/components/charts/candle-chart-types";
import type { LiveBarPaintCoalesce } from "@/components/charts/live-bar-paint-coalesce";
import { useQuoteDisplayClockMode } from "@/hooks/use-quote-display-clock-mode";
import { isAssetSessionOpen } from "@/lib/market/session";
import { resolveChartTimeZone } from "@/lib/quote-display-clock";

export type {
  DrawingTool,
  IndicatorFlags,
  ChartTradeMarker,
  QuoteHeaderLabels,
  ChartCorporateMarker,
  CandleChartHandle,
  CandleChartProps,
} from "@/components/charts/candle-chart-types";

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
      showViewControls = false,
      onFullscreenChange,
      regionSelectActive = false,
      onRegionSelectConfirm,
      onRegionSelectCancel,
      regionSelectHint,
      regionSelectCancelLabel,
    },
    ref,
  ) {
    const chartType = resolveCandleType(chartSettings, resolution);
    const showDrawingTools =
      showDrawingToolsProp && chartSettings.showDrawingTools;
    const dataShapeKey = chartType === "heikin" ? "heikin" : "raw";
    const shellRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<ChartInstance | null>(null);
    const kcRef = useRef<KLineChartsModule | null>(null);
    const barsRef = useRef(bars);
    const liveBarCallbackRef = useRef<((data: KLineData) => void) | null>(null);
    const livePaintRef = useRef<LiveBarPaintCoalesce | null>(null);
    const lastTickVolumeRef = useRef<number | null>(null);
    const hasMoreRef = useRef(hasMore);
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

    useEffect(() => {
      if (regionSelectActive) setDrawingTool("none");
    }, [regionSelectActive]);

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

    const syncIndicators = useCallback(
      (chart: ChartInstance, phase?: SyncCandleIndicatorsPhase) => {
        syncCandleIndicators(
          chart,
          flagsRef.current,
          indicatorIdsRef.current,
          phase ? { phase } : undefined,
        );
      },
      [],
    );

    useCandleChartInit({
      containerRef,
      chartRef,
      kcRef,
      barsRef,
      hasMoreRef,
      onLoadMoreRef,
      chartTypeRef,
      chartSettingsRef,
      showDrawingToolsRef,
      tipLabelsRef,
      corporateDetailForRef,
      indicatorIdsRef,
      liveBarCallbackRef,
      syncIndicators,
      setReady,
      resetKey,
      resolution,
      symbol,
      assetType,
      fillParent,
      locale,
      clockMode,
      chartFormatDate,
    });

    useCandleChartLiveTicks({
      chartRef,
      liveBarCallbackRef,
      livePaintRef,
      lastTickVolumeRef,
      historyGapAtRef,
      onHistoryGapRef,
      symbol,
      assetType,
      resolution,
      resetKey,
      liveTicks,
    });

    const axisChrome = axisChromeFromSettings(chartSettings);
    const hasBars = bars.length > 0;

    useCandleChartViewSync({
      chartRef,
      shellRef,
      barsRef,
      tradeMarkersRef,
      corporateEventsRef,
      chartSettingsRef,
      tipLabelsRef,
      corporateDetailForRef,
      ready,
      hasBars,
      locale,
      chartTimeZone,
      chartFormatDate,
      symbol,
      resolution,
      liveSession,
      fillParent,
      chartType,
      showDrawingTools,
      axisChrome,
      changeColorScheme,
      resolvedTheme,
      dataShapeKey,
      reloadKey,
      resetKey,
      onFullscreenChange,
      setFullscreen,
    });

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

    const corporateEventsKey = useCandleChartMarkerSync({
      chartRef,
      kcRef,
      tradeMarkersRef,
      corporateEventsRef,
      corpPopupActiveRef,
      indicatorIdsRef,
      chartSettingsRef,
      syncIndicators,
      tradeMarkers,
      corporateEvents,
      ready,
      changeColorScheme,
      chartType,
      resolution,
      symbol,
      showTradeMarkers: chartSettings.showTradeMarkers,
      flags,
    });

    useCandleChartCorporateHover({
      containerRef,
      shellRef,
      chartRef,
      corporateEventsRef,
      corpPopupActiveRef,
      setCorpPopup,
      ready,
      corporateEventsKey,
    });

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
        // Must go through startDrawing("none") so progress overlays are cancelled
        // — setState alone leaves isOverlayDrawing true and blocks selecting A.
        onExitDrawing: () => startDrawingRef.current("none"),
      },
    );

    const {
      startDrawing,
      clearDrawings,
      patchDrawingMode,
      toggleFullscreen,
      captureScreenshot,
      zoomIn,
      zoomOut,
      scrollLeft,
      scrollRight,
      resetView,
      barCloseAtClientX,
    } = useCandleChartActions({
      shellRef,
      containerRef,
      chartRef,
      kcRef,
      chartSettingsRef,
      tradeMarkersRef,
      tipLabelsRef,
      quoteHeaderLabelsRef,
      domainRef,
      brandRef,
      taglineRef,
      logoSrcRef,
      quoteRef,
      startUserDrawing,
      clearDrawingChrome,
      setDrawingTool,
      symbol,
      assetType,
      resolution,
      locale,
      liveSession,
      fillParent,
    });
    startDrawingRef.current = startDrawing;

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
          className={
            fullscreen || fillParent
              ? "relative flex min-h-0 w-full flex-1 flex-col"
              : "relative"
          }
        >
          <div
            ref={containerRef}
            className={candleChartPlotClass(fullscreen, fillParent)}
          />
          <ChartRegionSelectLayer
            active={regionSelectActive}
            chart={chartRef.current}
            bars={bars}
            hint={regionSelectHint}
            cancelLabel={regionSelectCancelLabel}
            onConfirm={(region) => onRegionSelectConfirm?.(region)}
            onCancel={() => onRegionSelectCancel?.()}
          />
          {showViewControls ? (
            <CandleChartViewControls
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onScrollLeft={scrollLeft}
              onScrollRight={scrollRight}
              onResetView={resetView}
            />
          ) : null}
          {chartSettings.showWatermark ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center pb-[8%]"
            >
              <span
                className="select-none text-[clamp(2rem,6vw,4.25rem)] font-semibold tracking-wide"
                style={{
                  color: "transparent",
                  WebkitTextStroke: "1.25px color-mix(in srgb, var(--muted) 32%, transparent)",
                }}
              >
                {`www.${domainRef.current.replace(/^www\./i, "")}`}
              </span>
            </div>
          ) : null}
        </div>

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
