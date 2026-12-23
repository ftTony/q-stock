"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  type MutableRefObject,
} from "react";
import type { KLineData } from "klinecharts";
import type { ChartInstance } from "@/components/charts/candle-chart-types";
import {
  liveBarHistoryGap,
  quoteToLiveBar,
  type LastBar,
} from "@/components/charts/candle-chart-live-tick";
import {
  createLiveBarPaintCoalesce,
  LIVE_BAR_PAINT_MIN_INTERVAL_MS,
  type LiveBarPaintCoalesce,
} from "@/components/charts/live-bar-paint-coalesce";
import { useQuoteChannels } from "@/hooks/use-quote-socket";
import type { ServerMessage } from "@/lib/market/stream/protocol";
import type { AssetType, CandleResolution } from "@/lib/types";

type Opts = {
  chartRef: MutableRefObject<ChartInstance | null>;
  liveBarCallbackRef: MutableRefObject<((data: KLineData) => void) | null>;
  livePaintRef: MutableRefObject<LiveBarPaintCoalesce | null>;
  lastTickVolumeRef: MutableRefObject<number | null>;
  historyGapAtRef: MutableRefObject<number>;
  onHistoryGapRef: MutableRefObject<(() => void) | undefined>;
  symbol: string;
  assetType: AssetType;
  resolution: string;
  resetKey: string | undefined;
  liveTicks?: { enabled: boolean; includeExtendedHours: boolean };
};

/**
 * Live tick → last bar. Only the primary symbol chart opts in; desk / multi
 * panes stay REST-driven. Paints go through rAF latest-wins coalesce.
 */
export function useCandleChartLiveTicks(opts: Opts): void {
  const {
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
  } = opts;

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
      minIntervalMs: LIVE_BAR_PAINT_MIN_INTERVAL_MS,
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
  }, [liveBarCallbackRef, livePaintRef]);

  // Reset the volume baseline whenever the series identity changes — a stale
  // cumulative value from the previous symbol would poison the first delta.
  useEffect(() => {
    lastTickVolumeRef.current = null;
    livePaintRef.current?.cancel();
  }, [symbol, assetType, resolution, resetKey, lastTickVolumeRef, livePaintRef]);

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
    [
      symbol,
      assetType,
      resolution,
      liveTicks?.includeExtendedHours,
      chartRef,
      liveBarCallbackRef,
      livePaintRef,
      lastTickVolumeRef,
      historyGapAtRef,
      onHistoryGapRef,
    ],
  );

  useQuoteChannels(liveChannels, onLiveQuote);
}
