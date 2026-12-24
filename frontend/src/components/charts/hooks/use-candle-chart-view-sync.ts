"use client";

import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from "react";
import type { ChartInstance } from "@/components/charts/candle-chart-types";
import { createChartFormatDate } from "@/components/charts/candle-chart-date-format";
import {
  chartGroupSign,
  createChartThousandsFormat,
} from "@/components/charts/candle-chart-number-format";
import { resolvePricePrecision } from "@/components/charts/candle-chart-price-precision";
import {
  axisChromeFromSettings,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import {
  resolveBaselineAnchor,
  syncChartBaseline,
} from "@/components/charts/candle-chart-baseline";
import { syncChartLineMarkers } from "@/components/charts/candle-chart-line-markers";
import {
  buildChartStyles,
  periodFromResolution,
  type TipLabels,
} from "@/components/charts/candle-chart-styles";
import { applyChartYAxisOverride } from "@/components/charts/candle-chart-y-axis";
import { syncCorporateEvents } from "@/components/charts/candle-chart-corporate-events";
import {
  syncTradeMarkers,
  type ChartTradeMarker,
} from "@/components/charts/candle-chart-trade-markers";
import type { ChartCorporateMarker } from "@/components/charts/candle-chart-corporate-events";
import type { ChartCandleType } from "@/components/charts/candle-chart-settings";
import type { OhlcvBar } from "@/lib/types";

type AxisChrome = ReturnType<typeof axisChromeFromSettings>;

type Opts = {
  chartRef: MutableRefObject<ChartInstance | null>;
  shellRef: RefObject<HTMLDivElement | null>;
  barsRef: MutableRefObject<OhlcvBar[]>;
  tradeMarkersRef: MutableRefObject<ChartTradeMarker[]>;
  corporateEventsRef: MutableRefObject<ChartCorporateMarker[]>;
  chartSettingsRef: MutableRefObject<ChartUiSettings>;
  tipLabelsRef: MutableRefObject<TipLabels>;
  corporateDetailForRef: MutableRefObject<(timestampMs: number) => string | null>;
  ready: boolean;
  hasBars: boolean;
  locale: string;
  chartTimeZone: string;
  chartFormatDate: () => ReturnType<typeof createChartFormatDate>;
  symbol: string;
  resolution: string;
  liveSession: boolean;
  fillParent: boolean;
  chartType: ChartCandleType;
  showDrawingTools: boolean;
  axisChrome: AxisChrome;
  changeColorScheme: string;
  resolvedTheme: string | undefined;
  dataShapeKey: string;
  reloadKey: string | undefined;
  resetKey: string | undefined;
  onFullscreenChange?: (fullscreen: boolean) => void;
  setFullscreen: Dispatch<SetStateAction<boolean>>;
};

/** Period / styles / locale / resize / fullscreen sync without remounting. */
export function useCandleChartViewSync(opts: Opts): void {
  const {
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
  } = opts;

  const reloadOverlays = (chart: ChartInstance) => {
    syncTradeMarkers(
      chart,
      chartSettingsRef.current.showTradeMarkers
        ? tradeMarkersRef.current
        : [],
    );
    syncCorporateEvents(chart, corporateEventsRef.current);
    const baselineOn = chartType === "baseline";
    syncChartBaseline(
      chart as never,
      baselineOn,
      baselineOn
        ? resolveBaselineAnchor(chart as never, barsRef.current)
        : null,
    );
    syncChartLineMarkers(chart as never, chartType === "line_markers");
  };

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
  }, [locale, chartTimeZone, ready, chartFormatDate, chartRef]);

  // Period / symbol change: setPeriod reloads via dataLoader (barsRef is current).
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    chart.setSymbol({
      ticker: symbol || "SYMBOL",
      pricePrecision: resolvePricePrecision(barsRef.current),
      volumePrecision: 2,
    });
    chart.setPeriod(periodFromResolution(resolution));
    reloadOverlays(chart);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- barsRef/settings refs
  }, [hasBars, ready, symbol, resolution, chartRef]);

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
    const baselineOn = chartType === "baseline";
    const markersOn = chartType === "line_markers";
    // Defer one frame so getDataList is populated after setStyles/setPeriod.
    const anchor = baselineOn
      ? resolveBaselineAnchor(chart as never, barsRef.current)
      : null;
    syncChartBaseline(chart as never, baselineOn, anchor);
    syncChartLineMarkers(chart as never, markersOn);
    const raf = baselineOn
      ? requestAnimationFrame(() => {
          const live = chartRef.current;
          if (!live) return;
          syncChartBaseline(
            live as never,
            true,
            resolveBaselineAnchor(live as never, barsRef.current),
          );
        })
      : 0;
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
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
    reloadOverlays(chart);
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
    reloadOverlays(chart);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reloadKey is the trigger
  }, [reloadKey, ready]);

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
  }, [onFullscreenChange, shellRef, chartRef, setFullscreen]);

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
  }, [ready, shellRef, chartRef]);

  // Flex parents can lay out after KC.init — kick resize once height is real.
  useEffect(() => {
    if (!ready) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      chartRef.current?.resize();
      raf2 = requestAnimationFrame(() => chartRef.current?.resize());
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [ready, resetKey, chartRef]);
}
