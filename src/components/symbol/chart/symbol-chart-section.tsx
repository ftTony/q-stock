"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import {
  CandleChart,
  type CandleChartHandle,
  type IndicatorFlags,
  type QuoteHeaderLabels,
} from "@/components/charts/candle-chart";
import { INDICATOR_KEYS } from "@/components/charts/candle-chart-overlays";
import {
  readChartUiSettings,
  resolveCandleType,
  writeChartUiSettings,
  type ChartCandleType,
  type ChartPriceAdjust,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import { CandleChartTypeMenu } from "@/components/charts/candle-chart-type-menu";
import { CandleChartToolbarActions } from "@/components/charts/candle-chart-toolbar-actions";
import { SymbolChartIndicatorStrip } from "@/components/symbol/chart/symbol-chart-indicator-strip";

import {
  ordersToTradeMarkers,
  snapTradeMarkersToBars,
} from "@/components/charts/candle-chart-trade-markers";

import {
  corporateEventsToMarkers,
  type ChartCorporateMarker,
} from "@/components/charts/candle-chart-corporate-events";
import { useCorporateEvents } from "@/hooks/query/use-corporate-events";
import { EmptyStateBlock } from "@/components/symbol/shared/symbol-empty-art";
import { SymbolMarketCredsEmpty } from "@/components/symbol/shared/symbol-market-creds-empty";
import { useNetworkOnline } from "@/hooks/use-network-online";
import type { DataFetchKind } from "@/lib/network/classify-data-fetch-error";
import {
  DATA_FETCH_EMPTY_EN,
  chartEmptyKey,
} from "@/lib/network/data-fetch-empty-label";
import {
  SymbolChartContextMenu,
  type ChartContextMenuState,
} from "@/components/symbol/chart/symbol-chart-context-menu";
import { ChartLoadingOverlay } from "@/components/ui/panel-skeleton";
import { TopToast } from "@/components/ui/top-toast";
import {
  emitSymbolShortcut,
  subscribeSymbolShortcut,
} from "@/lib/shortcuts/bus";
import { useTradingOrders } from "@/hooks/query/use-trading";
import { isMarketIndexSymbol } from "@/lib/market/indices";
import {
  notifyChartSettingsChanged,
  subscribeChartSettingsChanged,
} from "@/components/charts/chart-settings-events";
import { useSymbolWorkbenchStore } from "@/stores/symbol-workbench-store";
import { useChartRegionAskStore } from "@/stores/chart-region-ask-store";
import {
  isIntradayResolution,
  type AssetType,
  type CandleResolution,
  type OhlcvBar,
  type Quote,
} from "@/lib/types";


type Props = {
  resolution: CandleResolution;
  onResolutionChange: (r: CandleResolution) => void;
  includeExtendedHours: boolean;
  onIncludeExtendedHoursChange: (v: boolean) => void;
  /** CN/HK daily+ candles: forward-adjust (default) or raw. */
  priceAdjust: ChartPriceAdjust;
  onPriceAdjustChange: (v: ChartPriceAdjust) => void;
  resolutionLabels: Record<CandleResolution, string>;
  indicatorsLabel: string;
  intradayUnavailableLabel: string;
  flags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
  /** Turn off all user-toggled indicators (keeps alwaysOn like VOL). */
  onClearIndicators?: () => void;
  loadingChart: boolean;
  loadingLabel: string;
  candlesError?: boolean;
  candlesErrorKind?: DataFetchKind | null;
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
  /** Refetch REST candles when live ticks skip completed minutes. */
  onHistoryGap?: () => void;
  inWatchlist: boolean;
  watchBusy?: boolean;
  onToggleWatchlist: () => void | Promise<void>;
};

export const SymbolChartSection = memo(function SymbolChartSection({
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
  const locale = useLocale();
  const t = useTranslations("symbol");
  const tCommon = useTranslations("common");
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);
  const openOrderTicket = useSymbolWorkbenchStore((s) => s.openOrderTicket);
  const openOrderTicketAtLimit = useSymbolWorkbenchStore(
    (s) => s.openOrderTicketAtLimit,
  );
  const regionSelectActive = useChartRegionAskStore((s) => s.selectActive);
  const confirmChartRegion = useChartRegionAskStore((s) => s.confirmRegion);
  const cancelChartRegionSelect = useChartRegionAskStore((s) => s.cancelSelect);
  const chartRef = useRef<CandleChartHandle>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<ChartContextMenuState>(null);
  const [soonToast, setSoonToast] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<"neutral" | "success">("neutral");
  const [chartSettings, setChartSettings] = useState<ChartUiSettings>(() =>
    readChartUiSettings(),
  );
  const canTrade = !isMarketIndexSymbol(symbol);

  const onChartContextMenu = useCallback((e: ReactMouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const barClose = chartRef.current?.barCloseAtClientX(e.clientX) ?? null;
    setCtxMenu({ x: e.clientX, y: e.clientY, barClose });
  }, []);

  const onCtxOpenTrade = useCallback(
    (barClose?: number | null) => {
      if (barClose != null && barClose > 0) {
        openOrderTicketAtLimit(barClose);
        return;
      }
      openOrderTicket();
    },
    [openOrderTicket, openOrderTicketAtLimit],
  );

  useEffect(() => {
    setChartSettings(readChartUiSettings());
  }, []);

  useEffect(() => {
    return subscribeChartSettingsChanged(() => {
      setChartSettings(readChartUiSettings());
    });
  }, []);

  useEffect(() => {
    return subscribeSymbolShortcut((cmd) => {
      if (cmd === "clearDrawings") chartRef.current?.clearDrawings();
      if (cmd === "toggleFullscreen") chartRef.current?.toggleFullscreen();
      if (cmd === "screenshot") void chartRef.current?.captureScreenshot("download");
      if (cmd === "toggleDrawingTools") {
        const cur = readChartUiSettings();
        const next = {
          ...cur,
          showDrawingTools: !cur.showDrawingTools,
        };
        setChartSettings(next);
        writeChartUiSettings(next);
        queueMicrotask(() => notifyChartSettingsChanged());
      }
    });
  }, []);

  /** Defer fills until first bars paint — keep chart critical path lean. */
  const [markersArmed, setMarkersArmed] = useState(false);
  useEffect(() => {
    setMarkersArmed(false);
  }, [symbol, assetType]);
  useEffect(() => {
    if (markersArmed || loadingChart || bars.length === 0) return;
    let cancelled = false;
    const arm = () => {
      if (!cancelled) setMarkersArmed(true);
    };
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(arm, { timeout: 2500 });
    } else {
      timeoutId = setTimeout(arm, 400);
    }
    return () => {
      cancelled = true;
      if (idleId != null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, [markersArmed, loadingChart, bars.length]);

  const fillsQuery = useTradingOrders({
    status: "filled",
    symbol,
    assetType,
    enabled: signedIn && chartSettings.showTradeMarkers && markersArmed,
  });
  const tradeMarkers = useMemo(() => {
    const orders =
      (
        fillsQuery.data as
          | {
              orders?: Array<{
                id: string;
                side: string;
                status?: string;
                filledAt?: string | null;
                filledPrice?: number | null;
              }>;
            }
          | undefined
      )?.orders ?? [];
    const zh = locale.startsWith("zh");
    const raw = ordersToTradeMarkers(orders, {
      buy: zh ? "买" : "B",
      sell: zh ? "卖" : "S",
    });
    // Snap to loaded bars so intraday fills sit on the D/Q candle, not between.
    return snapTradeMarkersToBars(raw, bars);
  }, [fillsQuery.data, locale, bars]);

  const eventsQuery = useCorporateEvents(symbol, assetType, {
    // After first bars paint — do not contend with candles + chart chunk.
    enabled: markersArmed && chartSettings.showCorporateEvents,
  });
  const corporateMarkers = useMemo<ChartCorporateMarker[]>(() => {
    if (!chartSettings.showCorporateEvents) return [];
    const events = eventsQuery.data ?? [];
    if (!events.length) return [];
    return corporateEventsToMarkers(events, bars, {
      split: t("eventSplit"),
      reverseSplit: t("eventReverseSplit"),
      exDividend: t("eventExDividend"),
      formatSplitDetail: (n) => t("eventSplitDetail", { n }),
      formatReverseSplitDetail: (n) => t("eventReverseSplitDetail", { n }),
    });
  }, [chartSettings.showCorporateEvents, eventsQuery.data, bars, t]);
  const online = useNetworkOnline();
  const periods: CandleResolution[] = ["T", "1", "5", "D", "W", "M", "Q", "Y"];
  const activeChartType = resolveCandleType(chartSettings, resolution);
  const intradayEmpty =
    isIntradayResolution(resolution) && !loadingChart && bars.length === 0;
  const emptyKind: DataFetchKind | null =
    candlesErrorKind ??
    (!online && bars.length === 0 && !loadingChart ? "offline" : null);
  const showFetchEmpty =
    !loadingChart && bars.length === 0 && Boolean(emptyKind);
  const chartEmptyLabel = emptyKind
    ? (() => {
        const key = chartEmptyKey(emptyKind);
        return t.has(key) ? t(key) : DATA_FETCH_EMPTY_EN[emptyKind].chart;
      })()
    : null;

  const onChartSettingsChange = (next: ChartUiSettings) => {
    // Merge disk prefs so toolbar-owned fields (e.g. extended hours) are kept.
    const merged = { ...readChartUiSettings(), ...next };
    setChartSettings(merged);
    writeChartUiSettings(merged);
  };

  // Settings menu is the single write path for priceAdjust — mirror it into
  // the query state owned by use-symbol-page.
  useEffect(() => {
    if (chartSettings.priceAdjust !== priceAdjust) {
      onPriceAdjustChange(chartSettings.priceAdjust);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mirror-on-change
  }, [chartSettings.priceAdjust]);

  // Price-adjust toggle changes bar values, not counts — the chart must
  // reload AFTER the refetched bars land (dataLoader reads barsRef), so arm
  // a pending flag and fire the reload nonce on the next bars identity change.
  const [reloadNonce, setReloadNonce] = useState(0);
  const pendingAdjustReloadRef = useRef(false);
  useEffect(() => {
    pendingAdjustReloadRef.current = true;
  }, [priceAdjust]);
  useEffect(() => {
    if (!pendingAdjustReloadRef.current) return;
    pendingAdjustReloadRef.current = false;
    setReloadNonce((n) => n + 1);
  }, [bars]);

  const onChartTypeChange = (type: ChartCandleType) => {
    onChartSettingsChange({ ...chartSettings, chartType: type });
  };

  return (
    <div className="aw-surface-flush flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <TopToast
        message={soonToast}
        tone={toastTone}
        onDismiss={() => setSoonToast(null)}
      />
      <SymbolChartContextMenu
        open={ctxMenu}
        onClose={() => setCtxMenu(null)}
        symbol={symbol}
        assetType={assetType}
        inWatchlist={inWatchlist}
        watchBusy={watchBusy}
        onToggleWatchlist={onToggleWatchlist}
        onOpenTrade={canTrade ? onCtxOpenTrade : undefined}
        onClearDrawings={() => chartRef.current?.clearDrawings()}
        onClearIndicators={onClearIndicators}
        onOpenSettings={() => {
          emitSymbolShortcut("openChartWorkbenchSettings");
        }}
        onWatchAdded={() => {
          setToastTone("success");
          setSoonToast(tCommon("watchAdded"));
        }}
      />
      <div
        data-tour="tutorial-chart-toolbar"
        className="aw-chart-toolbar wb-edge-b relative z-20 flex shrink-0 flex-nowrap items-center gap-0.5 bg-[var(--surface)] px-2"
      >
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {periods.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onResolutionChange(key)}
              data-active={resolution === key}
              className="aw-toolbar-btn shrink-0"
            >
              {resolutionLabels[key]}
            </button>
          ))}
          {assetType === "stock" && isIntradayResolution(resolution) ? (
            <button
              type="button"
              onClick={() =>
                onIncludeExtendedHoursChange(!includeExtendedHours)
              }
              data-active={includeExtendedHours || undefined}
              className="aw-toolbar-btn shrink-0"
              title={t("chartExtendedHoursHint")}
            >
              {t("chartExtendedHours")}
            </button>
          ) : null}
          <span
            className="mx-1 hidden h-3 w-px shrink-0 bg-[var(--border)] lg:mx-1.5 lg:block"
            aria-hidden
          />
          <div className="hidden shrink-0 lg:block">
            <CandleChartTypeMenu
              value={activeChartType}
              onChange={onChartTypeChange}
            />
          </div>
          <SymbolChartIndicatorStrip
            flags={flags}
            keys={INDICATOR_KEYS}
            onFlagToggle={onFlagToggle}
            label={indicatorsLabel}
          />
        </div>
        <CandleChartToolbarActions
          fullscreen={fullscreen}
          onToggleFullscreen={() => chartRef.current?.toggleFullscreen()}
          onScreenshot={(mode) => chartRef.current?.captureScreenshot(mode)}
        />
      </div>

      {intradayEmpty ? (
        <div
          className="flex min-h-[280px] flex-1 items-center justify-center lg:min-h-0"
          onContextMenu={onChartContextMenu}
        >
          <EmptyStateBlock art="chart" label={intradayUnavailableLabel} />
        </div>
      ) : showFetchEmpty && emptyKind === "credentials" ? (
        <div
          className="flex min-h-[280px] flex-1 items-center justify-center lg:min-h-0"
          onContextMenu={onChartContextMenu}
        >
          <SymbolMarketCredsEmpty
            assetType={assetType}
            fallbackLabel={chartEmptyLabel ?? t("chartEmpty")}
          />
        </div>
      ) : showFetchEmpty ? (
        <div
          className="flex min-h-[280px] flex-1 items-center justify-center lg:min-h-0"
          onContextMenu={onChartContextMenu}
        >
          <EmptyStateBlock art="chart" label={chartEmptyLabel ?? t("chartEmpty")}>
            {onRetryCandles ? (
              <button
                type="button"
                className="qt-btn qt-btn-ghost mt-1 h-7 px-3 text-[12px]"
                onClick={() => onRetryCandles()}
              >
                {t.has("networkRetry") ? t("networkRetry") : "Retry"}
              </button>
            ) : null}
          </EmptyStateBlock>
        </div>
      ) : bars.length === 0 && !loadingChart ? (
        <div
          className="flex min-h-[280px] flex-1 items-center justify-center lg:min-h-0"
          onContextMenu={onChartContextMenu}
        >
          <SymbolMarketCredsEmpty
            assetType={assetType}
            fallbackLabel={t("chartEmpty")}
          />
        </div>
      ) : (
        <div
          className="relative min-h-0 w-full flex-1 overflow-hidden max-lg:min-h-[240px] [&_>div]:h-full [&_>div]:min-h-0 [&_>div]:rounded-none [&_>div]:border-0"
          onContextMenuCapture={onChartContextMenu}
        >
          <CandleChart
            ref={chartRef}
            bars={bars}
            flags={flags}
            onFlagToggle={onFlagToggle}
            indicatorsLabel={indicatorsLabel}
            showFloatingIndicators={false}
            showFloatingChrome={false}
            // Keep one chart across symbol soft-nav; setSymbol/setPeriod reload.
            // Remount only when asset class changes (session/style defaults).
            resetKey={assetType}
            // Price-adjust toggle changes bar values without count change.
            reloadKey={`${priceAdjust}:${reloadNonce}`}
            resolution={resolution}
            symbol={symbol}
            assetType={assetType}
            quoteRef={quoteRef}
            quoteHeaderLabels={quoteHeaderLabels}
            liveTicks={{
              enabled: isIntradayResolution(resolution),
              includeExtendedHours,
            }}
            fillParent
            onLoadMore={onLoadMore}
            loadingMore={loadingMore}
            hasMore={hasMore}
            onHistoryGap={onHistoryGap}
            tradeMarkers={
              chartSettings.showTradeMarkers ? tradeMarkers : []
            }
            corporateEvents={corporateMarkers}
            chartSettings={chartSettings}
            showViewControls={chartSettings.showViewControls}
            onFullscreenChange={setFullscreen}
            regionSelectActive={regionSelectActive}
            onRegionSelectConfirm={confirmChartRegion}
            onRegionSelectCancel={cancelChartRegionSelect}
            regionSelectHint={t("chartRegionSelectHint")}
            regionSelectCancelLabel={t("chartRegionCancel")}
          />
          {loadingChart ? (
            <ChartLoadingOverlay
              label={loadingLabel}
              placement={bars.length === 0 ? "center" : "corner"}
            />
          ) : null}
        </div>
      )}
    </div>
  );
});
