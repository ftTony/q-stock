"use client";

import { useCallback, useMemo } from "react";
import { SymbolChartSection } from "@/components/symbol/page/symbol-page-dynamics";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import {
  canEnableIndicator,
  getCatalogEntry,
} from "@/components/charts/indicators/chart-indicator-catalog";
import type { ChartPriceAdjust } from "@/components/charts/candle-chart-settings";
import type {
  AssetType,
  CandleResolution,
  OhlcvBar,
  Quote,
} from "@/lib/types";
import type { QuoteHeaderLabels } from "@/components/charts/candle-chart";

type Props = {
  resolution: CandleResolution;
  onResolutionChange: (r: CandleResolution) => void;
  includeExtendedHours: boolean;
  onIncludeExtendedHoursChange: (v: boolean) => void;
  priceAdjust: ChartPriceAdjust;
  onPriceAdjustChange: (v: ChartPriceAdjust) => void;
  resolutionLabels: Record<CandleResolution, string>;
  indicatorsLabel: string;
  intradayUnavailableLabel: string;
  flags: IndicatorFlags;
  onFlagsChange: (updater: (f: IndicatorFlags) => IndicatorFlags) => void;
  loadingChart: boolean;
  loadingLabel: string;
  /** Empty + fetch failed (often offline / no cache). */
  candlesError?: boolean;
  candlesErrorKind?: import("@/lib/network/classify-data-fetch-error").DataFetchKind | null;
  onRetryCandles?: () => void;
  bars: OhlcvBar[];
  assetType: AssetType;
  symbol: string;
  /** Stable ref to the latest quote (screenshot only); ticks must not re-render the chart. */
  quoteRef?: { current: Quote | null | undefined };
  quoteHeaderLabels?: QuoteHeaderLabels;
  onLoadMore: (earliestTime: number) => Promise<OhlcvBar[]>;
  loadingMore: boolean;
  hasMore: boolean;
  onHistoryGap?: () => void;
  inWatchlist: boolean;
  watchBusy: boolean;
  onToggleWatchlist: () => void;
};

/** Memoized chart island — keeps symbol-page-client under the line budget. */
export function SymbolPageChartSlot({
  resolution,
  onResolutionChange,
  includeExtendedHours,
  onIncludeExtendedHoursChange,
  priceAdjust,
  onPriceAdjustChange,
  resolutionLabels,
  indicatorsLabel,
  intradayUnavailableLabel,
  flags,
  onFlagsChange,
  loadingChart,
  loadingLabel,
  candlesError = false,
  candlesErrorKind = null,
  onRetryCandles,
  bars,
  assetType,
  symbol,
  quoteRef,
  quoteHeaderLabels,
  onLoadMore,
  loadingMore,
  hasMore,
  onHistoryGap,
  inWatchlist,
  watchBusy,
  onToggleWatchlist,
}: Props) {
  const onFlagToggle = useCallback(
    (key: string) => {
      onFlagsChange((f) => {
        const turningOn = !f[key];
        if (turningOn) {
          const enabled = new Set(
            Object.keys(f).filter((k) => f[k]),
          );
          if (!canEnableIndicator(enabled, key)) return f;
        }
        return { ...f, [key]: !f[key] };
      });
    },
    [onFlagsChange],
  );

  const onClearIndicators = useCallback(() => {
    onFlagsChange((f) => {
      const next = { ...f };
      for (const key of Object.keys(next)) {
        if (!next[key]) continue;
        const entry = getCatalogEntry(key);
        if (entry?.alwaysOn) continue;
        next[key] = false;
      }
      return next;
    });
  }, [onFlagsChange]);

  return useMemo(
    () => (
      <SymbolChartSection
        resolution={resolution}
        onResolutionChange={onResolutionChange}
        includeExtendedHours={includeExtendedHours}
        onIncludeExtendedHoursChange={onIncludeExtendedHoursChange}
        priceAdjust={priceAdjust}
        onPriceAdjustChange={onPriceAdjustChange}
        resolutionLabels={resolutionLabels}
        indicatorsLabel={indicatorsLabel}
        intradayUnavailableLabel={intradayUnavailableLabel}
        flags={flags}
        onFlagToggle={onFlagToggle}
        onClearIndicators={onClearIndicators}
        loadingChart={loadingChart}
        loadingLabel={loadingLabel}
        candlesError={candlesError}
        candlesErrorKind={candlesErrorKind}
        onRetryCandles={onRetryCandles}
        bars={bars}
        assetType={assetType}
        symbol={symbol}
        quoteRef={quoteRef}
        quoteHeaderLabels={quoteHeaderLabels}
        onLoadMore={onLoadMore}
        loadingMore={loadingMore}
        hasMore={hasMore}
        onHistoryGap={onHistoryGap}
        inWatchlist={inWatchlist}
        watchBusy={watchBusy}
        onToggleWatchlist={onToggleWatchlist}
      />
    ),
    [
      resolution,
      onResolutionChange,
      includeExtendedHours,
      onIncludeExtendedHoursChange,
      priceAdjust,
      onPriceAdjustChange,
      resolutionLabels,
      indicatorsLabel,
      intradayUnavailableLabel,
      flags,
      onFlagToggle,
      onClearIndicators,
      loadingChart,
      loadingLabel,
      candlesError,
      candlesErrorKind,
      onRetryCandles,
      bars,
      assetType,
      symbol,
      quoteRef,
      quoteHeaderLabels,
      onLoadMore,
      loadingMore,
      hasMore,
      onHistoryGap,
      inWatchlist,
      watchBusy,
      onToggleWatchlist,
    ],
  );
}
