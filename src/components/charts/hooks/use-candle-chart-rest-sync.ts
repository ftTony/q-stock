"use client";

import { useEffect, type RefObject } from "react";
import { countMissingRecentBars } from "@/components/charts/candle-chart-data-loader";
import { periodFromResolution } from "@/components/charts/candle-chart-styles";
import type { CandleResolution, OhlcvBar } from "@/lib/types";

type ChartPeriod = ReturnType<typeof periodFromResolution>;

type ChartLike = {
  getDataList?: () => Array<{ timestamp?: number }> | null;
  setSymbol: (symbol: {
    ticker: string;
    pricePrecision: number;
    volumePrecision: number;
  }) => void;
  setPeriod: (period: ChartPeriod) => void;
};

/**
 * When REST soft-refetch fills a hole that live ticks already painted past,
 * re-drive the dataLoader so the canvas picks up the middle bars.
 */
export function useCandleChartRestSync(opts: {
  chartRef: RefObject<ChartLike | null>;
  ready: boolean;
  bars: OhlcvBar[];
  symbol: string;
  resolution: CandleResolution | string;
  resolvePricePrecision: (bars: OhlcvBar[]) => number;
  reloadOverlays: (chart: ChartLike) => void;
}): void {
  const {
    chartRef,
    ready,
    bars,
    symbol,
    resolution,
    resolvePricePrecision,
    reloadOverlays,
  } = opts;

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !ready || !bars.length) return;
    const canvas = chart.getDataList?.() ?? [];
    if (!canvas.length) return;
    const missing = countMissingRecentBars(
      canvas.map((b) => Number(b.timestamp) || 0),
      bars,
    );
    if (missing < 3) return;
    chart.setSymbol({
      ticker: symbol || "SYMBOL",
      pricePrecision: resolvePricePrecision(bars),
      volumePrecision: 2,
    });
    chart.setPeriod(periodFromResolution(resolution as CandleResolution));
    reloadOverlays(chart);
    // Intentionally depend on `bars` identity from the query — that is the
    // soft-refetch signal. Overlay reload closes over latest refs in parent.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bars is the trigger
  }, [bars, ready, symbol, resolution]);
}
