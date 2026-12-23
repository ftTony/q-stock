"use client";

import { useEffect, type MutableRefObject, type RefObject } from "react";
import type { KLineData } from "klinecharts";
import type {
  ChartInstance,
  KLineChartsModule,
} from "@/components/charts/candle-chart-types";
import { createCandleGetBars } from "@/components/charts/candle-chart-data-loader";
import { createChartFormatDate } from "@/components/charts/candle-chart-date-format";
import {
  chartGroupSign,
  createChartThousandsFormat,
} from "@/components/charts/candle-chart-number-format";
import { resolvePricePrecision } from "@/components/charts/candle-chart-price-precision";
import {
  axisChromeFromSettings,
  resolveCandleType,
  type ChartCandleType,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import {
  buildChartStyles,
  FILL_PARENT_CHART_LAYOUT,
  periodFromResolution,
  type TipLabels,
} from "@/components/charts/candle-chart-styles";
import {
  DEFAULT_BAR_SPACE,
  chartLayoutWithBarSpaceLimit,
} from "@/components/charts/candle-chart-view-density";
import { applyChartYAxisOverride } from "@/components/charts/candle-chart-y-axis";
import { ensureCorporateEventOverlay } from "@/components/charts/candle-chart-corporate-events";
import { ensureLineMarkersIndicator } from "@/components/charts/candle-chart-line-markers";
import { ensurePaperFillOverlay } from "@/components/charts/candle-chart-trade-markers";
import {
  scheduleDeferredUserIndicatorSync,
  type SyncCandleIndicatorsPhase,
} from "@/components/charts/candle-chart-indicators";
import type { AssetType, OhlcvBar } from "@/lib/types";
import { isAssetSessionOpen } from "@/lib/market/session";
import {
  resolveChartTimeZone,
  type QuoteDisplayClockMode,
} from "@/lib/quote-display-clock";

type Opts = {
  containerRef: RefObject<HTMLDivElement | null>;
  chartRef: MutableRefObject<ChartInstance | null>;
  kcRef: MutableRefObject<KLineChartsModule | null>;
  barsRef: MutableRefObject<OhlcvBar[]>;
  hasMoreRef: MutableRefObject<boolean>;
  onLoadMoreRef: MutableRefObject<
    | ((earliestTime: number) => Promise<OhlcvBar[] | void> | void)
    | undefined
  >;
  chartTypeRef: MutableRefObject<ChartCandleType>;
  chartSettingsRef: MutableRefObject<ChartUiSettings>;
  showDrawingToolsRef: MutableRefObject<boolean>;
  tipLabelsRef: MutableRefObject<TipLabels>;
  corporateDetailForRef: MutableRefObject<(timestampMs: number) => string | null>;
  indicatorIdsRef: MutableRefObject<Record<string, string | null>>;
  liveBarCallbackRef: MutableRefObject<((data: KLineData) => void) | null>;
  syncIndicators: (
    chart: ChartInstance,
    phase?: SyncCandleIndicatorsPhase,
  ) => void;
  setReady: (ready: boolean) => void;
  resetKey: string | undefined;
  resolution: string;
  symbol: string;
  assetType: AssetType;
  fillParent: boolean;
  locale: string;
  clockMode: QuoteDisplayClockMode;
  chartFormatDate: () => ReturnType<typeof createChartFormatDate>;
};

/** Client-only klinecharts init + dispose. Remounts when `resetKey` changes. */
export function useCandleChartInit(opts: Opts): void {
  const {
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
  } = opts;

  useEffect(() => {
    let disposed = false;
    let cancelDeferredIndicators: (() => void) | null = null;
    const el = containerRef.current;
    if (!el) return;

    void Promise.all([
      import("klinecharts"),
      import("@/components/charts/indicators/chart-custom-indicators"),
      import("@/components/charts/indicators/chart-user-indicator-register"),
    ]).then(([KC, customInd, userInd]) => {
      if (disposed || !containerRef.current) return;
      kcRef.current = KC;
      ensurePaperFillOverlay(KC.registerOverlay);
      ensureCorporateEventOverlay(KC.registerOverlay);
      customInd.ensureCustomIndicators(KC.registerIndicator);
      userInd.ensureUserIndicators(KC.registerIndicator);
      ensureLineMarkersIndicator(KC.registerIndicator);
      // Shape overlays (rect/arrow) register on first drawing use — see startDrawing.
      const axisChrome = axisChromeFromSettings(chartSettingsRef.current);
      const layout = chartLayoutWithBarSpaceLimit(
        fillParent ? FILL_PARENT_CHART_LAYOUT : undefined,
      );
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
        layout: layout as never,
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
      chart.setBarSpace(DEFAULT_BAR_SPACE);
      // First paint: alwaysOn only; user indicators next frame.
      cancelDeferredIndicators = scheduleDeferredUserIndicatorSync(
        () => {
          if (disposed || chartRef.current !== chart) return;
          syncIndicators(chart, "alwaysOn");
        },
        () => {
          if (disposed || chartRef.current !== chart) return;
          syncIndicators(chart, "full");
        },
      );
      setReady(true);
    });

    return () => {
      disposed = true;
      cancelDeferredIndicators?.();
      cancelDeferredIndicators = null;
      setReady(false);
      if (chartRef.current && kcRef.current) {
        kcRef.current.dispose(chartRef.current);
      }
      chartRef.current = null;
      indicatorIdsRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remount on resetKey
  }, [resetKey]);
}
