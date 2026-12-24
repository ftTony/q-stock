"use client";

import {
  useEffect,
  useMemo,
  type MutableRefObject,
} from "react";
import type { ChartInstance } from "@/components/charts/candle-chart-types";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import {
  syncCorporateEvents,
  type ChartCorporateMarker,
} from "@/components/charts/candle-chart-corporate-events";
import {
  syncTradeMarkers,
  type ChartTradeMarker,
} from "@/components/charts/candle-chart-trade-markers";
import type { ChartUiSettings } from "@/components/charts/candle-chart-settings";
import type { KLineChartsModule } from "@/components/charts/candle-chart-types";

type Opts = {
  chartRef: MutableRefObject<ChartInstance | null>;
  kcRef: MutableRefObject<KLineChartsModule | null>;
  tradeMarkersRef: MutableRefObject<ChartTradeMarker[]>;
  corporateEventsRef: MutableRefObject<ChartCorporateMarker[]>;
  corpPopupActiveRef: MutableRefObject<string | null>;
  indicatorIdsRef: MutableRefObject<Record<string, string | null>>;
  chartSettingsRef: MutableRefObject<ChartUiSettings>;
  syncIndicators: (chart: ChartInstance) => void;
  tradeMarkers: ChartTradeMarker[];
  corporateEvents: ChartCorporateMarker[];
  ready: boolean;
  changeColorScheme: string;
  chartType: string;
  resolution: string;
  symbol: string;
  showTradeMarkers: boolean;
  flags: IndicatorFlags;
};

/** Trade / corporate overlays + user-indicator hot reload listeners. */
export function useCandleChartMarkerSync(opts: Opts): string {
  const {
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
    showTradeMarkers,
    flags,
  } = opts;

  useEffect(() => {
    const onUserIndicatorsChanged = () => {
      const KC = kcRef.current;
      const chart = chartRef.current;
      if (!KC || !chart) return;
      void import("@/components/charts/indicators/chart-user-indicator-register").then(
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
  }, [syncIndicators, chartRef, kcRef, indicatorIdsRef]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready) return;
    syncIndicators(chart);
  }, [flags, ready, syncIndicators, chartRef]);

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
    const marks = chartSettingsRef.current.showTradeMarkers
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
    showTradeMarkers,
    chartRef,
    chartSettingsRef,
    tradeMarkersRef,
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
    syncCorporateEvents(
      chart,
      corporateEventsRef.current,
      corpPopupActiveRef.current,
    );
    // `bars.length` omitted for the same reason as trade markers: history
    // load-more doesn't move existing event timestamps; the content key covers
    // real changes. Avoids rebuilding up to 60 axis overlays per page load.
  }, [
    ready,
    corporateEventsKey,
    resolution,
    symbol,
    chartRef,
    corporateEventsRef,
    corpPopupActiveRef,
  ]);

  return corporateEventsKey;
}
