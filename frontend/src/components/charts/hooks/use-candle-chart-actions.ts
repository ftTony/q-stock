"use client";

import {
  useCallback,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from "react";
import type { DrawingTool } from "@/components/charts/drawing/chart-drawing-icons";
import {
  isLiveDrawingTool,
  type LiveDrawingToolId,
} from "@/components/charts/drawing/chart-drawing-live";
import type {
  ChartInstance,
  KLineChartsModule,
} from "@/components/charts/candle-chart-types";
import {
  captureChartAction,
  chartScreenshotFilename,
  type ChartCaptureMode,
} from "@/components/charts/candle-chart-screenshot";
import { buildScreenshotQuote } from "@/components/charts/candle-chart-screenshot-quote";
import type { QuoteHeaderLabels } from "@/components/charts/candle-chart-screenshot-quote";
import {
  syncTradeMarkers,
  USER_DRAWINGS_GROUP,
  type ChartTradeMarker,
} from "@/components/charts/candle-chart-trade-markers";
import {
  readChartUiSettings,
  resolveCandleType,
  writeChartUiSettings,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import { notifyChartSettingsChanged } from "@/components/charts/chart-settings-events";
import type { TipLabels } from "@/components/charts/candle-chart-styles";
import { DEFAULT_BAR_SPACE } from "@/components/charts/candle-chart-view-density";
import type { AssetType, Quote } from "@/lib/types";

type Opts = {
  shellRef: RefObject<HTMLDivElement | null>;
  containerRef: RefObject<HTMLDivElement | null>;
  chartRef: MutableRefObject<ChartInstance | null>;
  kcRef: MutableRefObject<KLineChartsModule | null>;
  chartSettingsRef: MutableRefObject<ChartUiSettings>;
  tradeMarkersRef: MutableRefObject<ChartTradeMarker[]>;
  tipLabelsRef: MutableRefObject<TipLabels>;
  quoteHeaderLabelsRef: MutableRefObject<QuoteHeaderLabels | undefined>;
  domainRef: MutableRefObject<string>;
  brandRef: MutableRefObject<string>;
  taglineRef: MutableRefObject<string>;
  logoSrcRef: MutableRefObject<string>;
  quoteRef?: { current: Quote | null | undefined };
  startUserDrawing: (tool: LiveDrawingToolId) => void;
  clearDrawingChrome: () => void;
  setDrawingTool: Dispatch<SetStateAction<DrawingTool>>;
  symbol: string;
  assetType: AssetType;
  resolution: string;
  locale: string;
  liveSession: boolean;
  fillParent: boolean;
};

export function useCandleChartActions(opts: Opts) {
  const {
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
  } = opts;

  const startDrawing = useCallback(
    (tool: DrawingTool) => {
      setDrawingTool(tool);
      if (tool === "none" || !isLiveDrawingTool(tool)) {
        // Pointer / pan: drop progress + unstick MAX zLevels so older drawings hit.
        const chart = chartRef.current;
        if (chart) {
          void import("@/components/charts/drawing/chart-user-drawing").then(
            ({ normalizeUserDrawings }) => {
              if (chartRef.current !== chart) return;
              normalizeUserDrawings(chart as never);
            },
          );
        }
        return;
      }
      const KC = kcRef.current;
      const run = () => startUserDrawing(tool);
      if (!KC) {
        run();
        return;
      }
      void import("@/components/charts/drawing/chart-drawing-overlay-ensure")
        .then(({ ensureOverlaysForDrawingTool }) =>
          ensureOverlaysForDrawingTool(tool, KC.registerOverlay),
        )
        .then(async () => {
          const chart = chartRef.current;
          if (chart) {
            const { refreshAnnotateOverlayFigures } = await import(
              "@/components/charts/drawing/chart-annotate-overlays"
            );
            refreshAnnotateOverlayFigures(chart as never);
          }
        })
        .then(() => run())
        .catch(() => run());
    },
    [chartRef, kcRef, setDrawingTool, startUserDrawing],
  );

  const clearDrawings = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.removeOverlay({ groupId: USER_DRAWINGS_GROUP });
    setDrawingTool("none");
    clearDrawingChrome();
    syncTradeMarkers(
      chart,
      chartSettingsRef.current.showTradeMarkers
        ? tradeMarkersRef.current
        : [],
    );
  }, [
    chartRef,
    chartSettingsRef,
    clearDrawingChrome,
    setDrawingTool,
    tradeMarkersRef,
  ]);

  const patchDrawingMode = useCallback(
    (partial: {
      drawingMagnet?: boolean;
      drawingContinuous?: boolean;
    }) => {
      const next = { ...readChartUiSettings(), ...partial };
      writeChartUiSettings(next);
      queueMicrotask(() => notifyChartSettingsChanged());
    },
    [],
  );

  const toggleFullscreen = useCallback(async () => {
    const shell = shellRef.current;
    if (!shell) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.requestFullscreen();
    } catch {
      /* browser may block without gesture / support */
    }
  }, [shellRef]);

  const captureScreenshot = useCallback(
    (mode: ChartCaptureMode = "download") => {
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
    },
    [
      assetType,
      brandRef,
      chartRef,
      chartSettingsRef,
      domainRef,
      fillParent,
      liveSession,
      locale,
      logoSrcRef,
      quoteHeaderLabelsRef,
      quoteRef,
      resolution,
      symbol,
      taglineRef,
      tipLabelsRef,
    ],
  );

  const zoomIn = useCallback(() => {
    chartRef.current?.zoomAtCoordinate(1.2, undefined, 200);
  }, [chartRef]);

  const zoomOut = useCallback(() => {
    chartRef.current?.zoomAtCoordinate(1 / 1.2, undefined, 200);
  }, [chartRef]);

  const scrollLeft = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.scrollByDistance(-3 * chart.getBarSpace().bar, 200);
  }, [chartRef]);

  const scrollRight = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.scrollByDistance(3 * chart.getBarSpace().bar, 200);
  }, [chartRef]);

  /** Restore the default bar width and jump back to the newest bar. */
  const resetView = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.zoomAtCoordinate(DEFAULT_BAR_SPACE / chart.getBarSpace().bar);
    chart.scrollToRealTime(200);
  }, [chartRef]);

  const barCloseAtClientX = useCallback(
    (clientX: number): number | null => {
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
    },
    [chartRef, containerRef],
  );

  return {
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
  };
}
