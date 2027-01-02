"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { readChartUiSettings, writeChartUiSettings } from "@/components/charts/candle-chart-settings";
import { notifyChartSettingsChanged } from "@/components/charts/chart-settings-events";
import { prefetchDrawingToolsAndChrome } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import {
  finishTutorialGuide,
  requestIndicatorLibrary,
  requestOptionTool,
} from "@/components/symbol/tutorial/symbol-tutorial-bus";
import { SymbolTutorialGuide } from "@/components/symbol/tutorial/symbol-tutorial-guide";
import type {
  TutorialAction,
  TutorialResume,
} from "@/components/symbol/tutorial/symbol-tutorial-model";
import { SymbolPageChartSlot } from "@/components/symbol/chart/symbol-page-chart-slot";
import { SymbolPageOverlays } from "@/components/symbol/page/symbol-page-overlays";
import { SymbolWorkbenchBody } from "@/components/symbol/page/symbol-workbench-body";
import {
  SymbolNavPendingProvider,
} from "@/components/symbol/page/symbol-nav-pending";
import {
  candleResolutionLabels,
  panelTabFor,
} from "@/components/symbol/page/symbol-page-tab-utils";
import { useSymbolPage } from "@/components/symbol/hooks/use-symbol-page";
import { useSymbolWorkbenchPanels } from "@/components/symbol/hooks/use-symbol-workbench-panels";
import { useRailResize } from "@/components/symbol/hooks/use-rail-resize";
import { useWatchlistResize } from "@/components/symbol/hooks/use-watchlist-resize";
import {
  useSymbolLayoutPrefs,
  type LayoutModuleKey,
} from "@/components/symbol/hooks/use-symbol-layout-prefs";
import { clearStackBottomHeight } from "@/components/symbol/hooks/use-stack-bottom-resize";
import type { SideIconId } from "@/components/symbol/rail/symbol-side-icon-rail";
import { SymbolShortcutsHelp } from "@/components/symbol/page/symbol-page-dynamics";
import { SymbolQuoteFeedHost } from "@/components/symbol/quote/symbol-quote-feed-host";
import { SymbolQuoteRefSync } from "@/components/symbol/quote/symbol-quote-ref-sync";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { TopToast } from "@/components/ui/top-toast";
import { LG_MIN, useMinWidth } from "@/hooks/use-min-width";
import { useSymbolPageShortcuts } from "@/components/symbol/hooks/use-symbol-page-shortcuts";
import { useWarmSymbolChart } from "@/components/symbol/hooks/use-warm-symbol-chart";
import {
  SYMBOL_PAGE_SHORTCUTS_NAMESPACES,
  SYMBOL_PAGE_TUTORIAL_GUIDE_NAMESPACES,
} from "@/i18n/symbol-page-namespaces";
import { emitSymbolShortcut } from "@/lib/shortcuts/bus";
import { isMarketIndexSymbol } from "@/lib/market/indices";
import type { SymbolSeoCopy } from "@/lib/seo/symbol-metadata";
import type { AssetType, OhlcvBar, Quote } from "@/lib/types";
import type { QuoteHeaderLabels } from "@/components/charts/candle-chart";
import { useSymbolWorkbenchStore } from "@/stores/symbol-workbench-store";
import { recordRecentSymbol } from "@/lib/symbol/recent-symbols";
import "./styles/apple-workbench.css";
import "./styles/apple-quote-chrome.css";

type Props = {
  symbol: string;
  assetType: AssetType;
  initialQuote?: Quote | null;
  initialBars?: OhlcvBar[] | null;
  seoCopy: SymbolSeoCopy;
  seoPeers: string[];
};

/** Opens Plan + expands research card when `?plan=research` (Suspense for searchParams). */
function SymbolResearchDeepLink({
  symbol,
  assetType,
  openPlan,
}: {
  symbol: string;
  assetType: AssetType;
  openPlan: () => void;
}) {
  const searchParams = useSearchParams();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (searchParams.get("plan") !== "research") return;
    const key = `${assetType}:${symbol}`;
    if (handled.current === key) return;
    handled.current = key;
    openPlan();
    useSymbolWorkbenchStore.getState().bumpResearchExpand();
  }, [searchParams, assetType, symbol, openPlan]);
  return null;
}

export function SymbolPageClient({
  symbol,
  assetType,
  initialQuote = null,
  initialBars = null,
  seoCopy,
  seoPeers,
}: Props) {
  const isIndex = isMarketIndexSymbol(symbol);
  const isDesktop = useMinWidth(LG_MIN);
  const tLayout = useTranslations("symbolLayout");
  const tNav = useTranslations("nav");
  const tSymbol = useTranslations("symbol");
  const layout = useSymbolLayoutPrefs();
  useWarmSymbolChart();
  const isStack = isDesktop && layout.prefs.layoutMode === "stack";
  const rail = useRailResize();
  const watch = useWatchlistResize();
  const { setModule: setLayoutModule, resetLayout, setLayoutMode } = layout;
  const {
    open: railOpen,
    setOpen: setRailOpenState,
    resetWidth: resetRailWidth,
  } = rail;
  const {
    open: watchOpen,
    setOpen: setWatchOpenState,
    resetWidth: resetWatchWidth,
  } = watch;
  const stackTab = useSymbolWorkbenchStore((state) => state.stackTab);
  const setStackTab = useSymbolWorkbenchStore((state) => state.setStackTab);
  const setAiOverlayOpen = useSymbolWorkbenchStore(
    (state) => state.onAiOpenChange,
  );
  const newsFeedTab = useSymbolWorkbenchStore((state) => state.newsFeedTab);
  const identity = useSymbolWorkbenchStore((state) => state.identity);
  const setIdentity = useSymbolWorkbenchStore((state) => state.setIdentity);
  const resetForIdentity = useSymbolWorkbenchStore(
    (state) => state.resetForIdentity,
  );
  const identityRef = useRef(identity);
  const [stackKey, setStackKey] = useState(0);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  /** 「动手试试」spotlight: set after the action runs, cleared on dismiss. */
  const [tutorialGuideAction, setTutorialGuideAction] =
    useState<TutorialAction | null>(null);
  /** Lesson + step to restore when the spotlight guide finishes. */
  const [tutorialResume, setTutorialResume] =
    useState<TutorialResume | null>(null);

  useLayoutEffect(() => {
    const previous = identityRef.current;
    const next = { symbol, assetType };
    if (previous.symbol === "") {
      setIdentity(next);
    } else if (
      previous.symbol !== symbol ||
      previous.assetType !== assetType
    ) {
      resetForIdentity(next);
    }
    identityRef.current = next;
    recordRecentSymbol(next);
  }, [assetType, resetForIdentity, setIdentity, symbol]);

  useLayoutEffect(() => {
    if (!layout.ready || !isDesktop) return;
    watch.setOpen(layout.prefs.modules.watchlist);
    rail.setOpen(layout.prefs.modules.rail);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate sync only
  }, [layout.ready, isDesktop]);

  const setWatchOpen = useCallback(
    (next: boolean | ((v: boolean) => boolean)) => {
      const value = typeof next === "function" ? next(watchOpen) : next;
      if (value !== watchOpen) setWatchOpenState(value);
      setLayoutModule("watchlist", value);
    },
    [watchOpen, setWatchOpenState, setLayoutModule],
  );

  const setRailOpen = useCallback(
    (next: boolean | ((v: boolean) => boolean)) => {
      const value = typeof next === "function" ? next(railOpen) : next;
      if (value !== railOpen) setRailOpenState(value);
      setLayoutModule("rail", value);
    },
    [railOpen, setRailOpenState, setLayoutModule],
  );

  // Watchlist context menu may navigate then ask for trade/alert on the new page.
  const takeAfterNav = useSymbolWorkbenchStore((state) => state.takeAfterNav);
  const storeOpenOrderTicket = useSymbolWorkbenchStore(
    (state) => state.openOrderTicket,
  );
  useEffect(() => {
    const pending = takeAfterNav();
    if (!pending) return;
    if (pending === "trade") {
      storeOpenOrderTicket();
      return;
    }
    if (pending === "alert") {
      setRailOpen(true);
      window.setTimeout(() => emitSymbolShortcut("alert"), 0);
    }
  }, [symbol, assetType, takeAfterNav, storeOpenOrderTicket, setRailOpen]);

  const s = useSymbolPage(symbol, assetType, isIndex, initialQuote, {
    initialBars,
    // Only prefetch earnings when rail is open or user is on fundamentals stack tabs.
    prefetchEarnings:
      isDesktop &&
      (rail.open || stackTab === "earnings" || stackTab === "profile"),
    // Stack defaults to news UI without flipping page tab off chart on first paint.
    prefetchNews: isStack && stackTab === "news",
    prefetchPress: isStack && stackTab === "news",
    isDesktop,
  });

  const desktopQuoteTabs = useMemo(() => {
    if (isStack) return s.tabs.filter((x) => x.id === "chart");
    return s.tabs.filter((x) => x.id !== "news" && x.id !== "press");
  }, [s.tabs, isStack]);

  const mobileMoreTabs = useMemo(
    () =>
      s.tabs.filter(
        (x) => x.id !== "chart" && x.id !== "press" && x.id !== "comments",
      ),
    [s.tabs],
  );

  const p = useSymbolWorkbenchPanels({
    symbol,
    assetType,
    isDesktop,
    setRailOpen,
    mobileMoreTabs,
  });
  const {
    dock,
    closeDock,
    openPlan,
    openOrderTicket,
    openReview,
    onSideSelect: selectSide,
    setAiOpen,
  } = p;

  useSymbolPageShortcuts({
    symbol,
    assetType,
    isIndex,
    isDesktop,
    isStack,
    tabs: s.tabs,
    setTab: s.setTab,
    setResolution: s.setResolution,
    setStackTab,
    setLayoutMode,
    setShortcutsHelpOpen,
    openPlan,
    openOrderTicket,
    openReview,
    closeDock,
    openScreener: () => selectSide("screener"),
    setAiOpen,
    setWatchOpen,
    setRailOpen,
  });

  useEffect(() => {
    if (layout.prefs.modules.newsDock) return;
    if (dock === "news") closeDock();
  }, [layout.prefs.modules.newsDock, dock, closeDock]);

  const onModuleChange = useCallback(
    (key: LayoutModuleKey, value: boolean) => {
      setLayoutModule(key, value);
      if (key === "watchlist") setWatchOpenState(value);
      if (key === "rail") setRailOpenState(value);
      if (key === "newsDock" && !value && dock === "news") closeDock();
    },
    [setLayoutModule, setWatchOpenState, setRailOpenState, dock, closeDock],
  );

  const onResetLayout = useCallback(() => {
    resetLayout();
    resetWatchWidth();
    resetRailWidth();
    clearStackBottomHeight();
    setStackKey((k) => k + 1);
    setStackTab("news");
    setWatchOpenState(false);
    if (isDesktop) setRailOpenState(true);
  }, [
    resetLayout,
    resetWatchWidth,
    resetRailWidth,
    setWatchOpenState,
    setRailOpenState,
    isDesktop,
    setStackTab,
  ]);

  const openSymbolReview = openReview;

  const onSideSelect = useCallback(
    (id: SideIconId) => {
      // Trade: stack → drawer+tab; side → bottom desk + rail ticket.
      if (id === "trade") {
        if (isStack ? dock === "trade" : p.sideTradeDeskOpen) {
          closeDock();
          p.setSideTradeDeskOpen(false);
          return;
        }
        openOrderTicket();
        return;
      }
      if (!isStack) {
        // News / comments / AI / screener: replace right rail (or screener drawer).
        p.setSideTradeDeskOpen(false);
        setRailOpen(true);
        selectSide(id);
        return;
      }
      if (id === "screener") {
        selectSide("screener");
        return;
      }
      setAiOpen(false);
      closeDock();
      if (id === "news") setStackTab("news");
      else if (id === "comments") setStackTab("comments");
      else if (id === "ai") setStackTab("ai");
    },
    [
      isStack,
      dock,
      p.sideTradeDeskOpen,
      p.setSideTradeDeskOpen,
      selectSide,
      openOrderTicket,
      setAiOpen,
      closeDock,
      setStackTab,
      setRailOpen,
    ],
  );

  /** Tutorial「动手试试」: close the drawer, then jump into the real feature. */
  const handleTryLesson = useCallback(
    (action: TutorialAction, resume: TutorialResume) => {
      setTutorialResume(resume);
      p.setSeoOpen(false);
      switch (action) {
        case "drawing":
        case "drawingEdit": {
          const cur = readChartUiSettings();
          if (!cur.showDrawingTools) {
            void prefetchDrawingToolsAndChrome();
            writeChartUiSettings({ ...cur, showDrawingTools: true });
            queueMicrotask(() => notifyChartSettingsChanged());
          }
          s.setTab("chart");
          break;
        }
        case "indicators":
        case "customIndicator":
          s.setTab("chart");
          queueMicrotask(() => requestIndicatorLibrary());
          break;
        case "period":
          s.setResolution("D");
          s.setTab("chart");
          break;
        case "ai":
          if (isStack) {
            setStackTab("ai");
            p.closeDock();
          } else {
            p.setAiOpen(true);
          }
          break;
        case "optionsChain":
          s.setTab("derivatives");
          break;
        case "optionsTool":
          // Open the in-page option strategy drawer, not the standalone estimator.
          s.setTab("derivatives");
          requestOptionTool();
          break;
        case "plan":
          openPlan();
          break;
        case "watchlist":
          setWatchOpen(true);
          break;
        case "screener":
          selectSide("screener");
          break;
        default:
          break;
      }
      // Show the beginner spotlight once the feature has mounted. If it has
      // no visible anchors the guide closes itself immediately and reopens
      // the tutorial below.
      setTutorialGuideAction(action);
    },
    [p, s, isStack, setStackTab, openPlan, setWatchOpen, selectSide],
  );

  /** Guide finished (or had nothing to highlight): return to the lesson. */
  const closeTutorialGuide = useCallback(() => {
    setTutorialGuideAction(null);
    // Close overlays 「动手试试」 opened so the restored drawer is the only modal.
    finishTutorialGuide();
    if (tutorialResume) p.setSeoOpen(true);
  }, [tutorialResume, p]);

  /** A normal drawer close must not resurrect an old restore point. */
  const onSeoOpenChange = useCallback(
    (open: boolean) => {
      if (!open) setTutorialResume(null);
      p.setSeoOpen(open);
    },
    [p],
  );

  const marketCap = useMemo(() => {
    const hit = s.earningsMetrics.find((m) => m.key === "marketCapitalization");
    const v = hit?.value;
    return v != null && Number.isFinite(v) ? v * 1e6 : null;
  }, [s.earningsMetrics]);

  const panelTab = isStack ? "chart" : panelTabFor(isDesktop, s.tab);
  const resolutionLabels = useMemo(() => candleResolutionLabels(s.t), [s.t]);
  const chartEnabled = !isDesktop || layout.prefs.modules.chart;

  const onToggleWatchlist = s.toggleWatchlist;
  const onHistoryGap = useCallback(() => {
    void s.refetchCandles();
  }, [s]);

  // Screenshot header reads this ref on demand — synced by QuoteRefSync island.
  const quoteRef = useRef<Quote | null | undefined>(initialQuote);

  const quoteHeaderLabels = useMemo<QuoteHeaderLabels>(
    () => ({
      sessionOpen: tNav("marketOpen"),
      sessionClosed: tNav("marketClosed"),
      open: tSymbol("open"),
      high: tSymbol("high"),
      low: tSymbol("low"),
      prevClose: tSymbol("prevClose"),
      volume: tSymbol("volume"),
      turnover: tSymbol("turnover"),
    }),
    [tNav, tSymbol],
  );

  const chartSlot = chartEnabled ? (
    <SymbolPageChartSlot
      resolution={s.resolution}
      onResolutionChange={s.setResolution}
      includeExtendedHours={s.includeExtendedHours}
      onIncludeExtendedHoursChange={s.setIncludeExtendedHours}
      priceAdjust={s.priceAdjust}
      onPriceAdjustChange={s.setPriceAdjust}
      resolutionLabels={resolutionLabels}
      indicatorsLabel={s.t("indicators")}
      intradayUnavailableLabel={s.t("intradayUnavailable")}
      flags={s.flags}
      onFlagsChange={s.setFlags}
      loadingChart={s.loadingChart}
      loadingLabel={s.tCommon("loading")}
      candlesError={s.candlesError}
      candlesErrorKind={s.candlesErrorKind}
      onRetryCandles={() => void s.refetchCandles()}
      bars={s.bars}
      assetType={assetType}
      symbol={symbol}
      quoteRef={quoteRef}
      quoteHeaderLabels={quoteHeaderLabels}
      onLoadMore={s.loadMoreCandles}
      loadingMore={s.loadingMoreCandles}
      hasMore={s.hasMoreCandles}
      onHistoryGap={onHistoryGap}
      inWatchlist={s.inWatchlist}
      watchBusy={s.watchBusy}
      onToggleWatchlist={onToggleWatchlist}
    />
  ) : (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-[13px] text-[var(--muted)]">{tLayout("chartHidden")}</p>
      <button
        type="button"
        className="qt-btn qt-btn-primary"
        onClick={() => onModuleChange("chart", true)}
      >
        {tLayout("chartHiddenAction")}
      </button>
    </div>
  );

  return (
    <SymbolNavPendingProvider
      loadedSymbol={symbol}
      loadedAssetType={assetType}
    >
      <div
        className="aw aw-stack flex h-full min-h-0 max-w-full flex-1 flex-col overflow-hidden bg-[var(--aw-canvas)]"
        onContextMenu={(e) => {
          e.preventDefault();
        }}
      >
        <SymbolQuoteFeedHost
          symbol={symbol}
          assetType={assetType}
          initialQuote={initialQuote}
        />
        <SymbolQuoteRefSync
          symbol={symbol}
          assetType={assetType}
          quoteRef={quoteRef}
        />
        <TopToast
          key={s.toastKey}
          message={s.toastMsg}
          tone={s.toastTone}
          onDismiss={s.clearToast}
        />
        <Suspense fallback={null}>
          <SymbolResearchDeepLink
            symbol={symbol}
            assetType={assetType}
            openPlan={openPlan}
          />
        </Suspense>
        {shortcutsHelpOpen ? (
          <LazyMergeMessages namespaces={SYMBOL_PAGE_SHORTCUTS_NAMESPACES}>
            <SymbolShortcutsHelp
              open={shortcutsHelpOpen}
              onClose={() => setShortcutsHelpOpen(false)}
            />
          </LazyMergeMessages>
        ) : null}
        {tutorialGuideAction ? (
          <LazyMergeMessages
            namespaces={SYMBOL_PAGE_TUTORIAL_GUIDE_NAMESPACES}
          >
            <SymbolTutorialGuide
              action={tutorialGuideAction}
              onClose={closeTutorialGuide}
            />
          </LazyMergeMessages>
        ) : null}
        <SymbolWorkbenchBody
          symbol={symbol}
          assetType={assetType}
          isIndex={isIndex}
          isDesktop={isDesktop}
          isStack={isStack}
          layoutPrefs={layout.prefs}
          onLayoutModeChange={setLayoutMode}
          onModuleChange={onModuleChange}
          onResetLayout={onResetLayout}
          s={s}
          p={p}
          rail={rail}
          watch={watch}
          setWatchOpen={setWatchOpen}
          setRailOpen={setRailOpen}
          panelTab={panelTab}
          desktopQuoteTabs={desktopQuoteTabs}
          mobileMoreTabs={mobileMoreTabs}
          chartSlot={chartSlot}
          marketCap={marketCap}
          stackTab={stackTab}
          setStackTab={setStackTab}
          stackKey={stackKey}
          newsFeedTab={newsFeedTab}
          openOrderTicket={openOrderTicket}
          openPlan={openPlan}
          openSymbolReview={openSymbolReview}
          onSideSelect={onSideSelect}
          onToggleWatchlist={onToggleWatchlist}
          aboutLabel={seoCopy.tutorialLabel}
          onOpenAbout={() => p.setSeoOpen(true)}
          resizing={
            rail.dragging ||
            watch.dragging ||
            rail.settling ||
            watch.settling
          }
        />
        <SymbolPageOverlays
          isDesktop={isDesktop}
          isStack={isStack}
          dockReady={p.dockReady}
          dock={
            isStack
              ? p.dock === "trade" || p.dock === "screener"
                ? p.dock
                : null
              : // Side: news/comments/trade live in the rail — only screener stays a drawer.
                p.dock === "screener"
                ? "screener"
                : null
          }
          onCloseDock={p.closeDock}
          tradeDockView="ticket"
          onTradeDockViewChange={p.setTradeDockView}
          tradeTicketOnly
          symbol={symbol}
          assetType={assetType}
          isIndex={isIndex}
          boundStrategyId={p.boundStrategyId}
          boundRuleName={p.boundRuleName}
          onBoundStrategyChange={p.onBoundStrategyChange}
          onOpenAi={() => {
            if (isStack) {
              setStackTab("ai");
              p.closeDock();
              return;
            }
            p.setAiOpen(true);
          }}
          onOpenPlan={openPlan}
          onOpenSymbolReview={openSymbolReview}
          newsFeedTab={newsFeedTab}
          onNewsFeedTabChange={s.setTab}
          news={s.news}
          press={s.press}
          comments={s.comments}
          commentText={s.commentText}
          onCommentTextChange={s.setCommentText}
          onPostComment={s.postComment}
          onDeleteComment={s.deleteComment}
          commentBusy={s.commentBusy}
          canComment={Boolean(s.session?.user)}
          currentUserId={s.session?.user?.id}
          commentsPlaceholder={s.tComments("placeholder")}
          commentsPost={s.tComments("post")}
          commentsEmpty={s.tComments("empty")}
          commentsDelete={s.tComments("delete")}
          tabLoading={s.tabLoading}
          newsReady={s.newsReady}
          pressReady={s.pressReady}
          degraded={s.degraded}
          degradedLabel={s.tCommon("degraded")}
          errorLabel={s.tCommon("error")}
          loadingLabel={s.tCommon("loading")}
          mobilePlanReady={p.mobilePlanReady}
          mobilePlanOpen={p.mobilePlanOpen}
          onCloseMobilePlan={() => p.setMobilePlanOpen(false)}
          focusPlanToken={p.planFocusKey}
          focusReviewToken={p.reviewFocusKey}
          highlightOrderId={p.highlightOrderId}
          onRequestOrder={openOrderTicket}
          inWatchlist={s.inWatchlist}
          watchBusy={s.watchBusy}
          onToggleWatchlist={onToggleWatchlist}
          aiReady={p.aiReady}
          aiOpen={!isDesktop && p.aiOpen}
          onAiOpenChange={(open) => setAiOverlayOpen(open, isStack)}
          seoOpen={p.seoOpen}
          onSeoOpenChange={onSeoOpenChange}
          seoCopy={seoCopy}
          seoPeers={seoPeers}
          tutorialResume={tutorialResume}
          onOpenShortcutsHelp={() => setShortcutsHelpOpen(true)}
          onTryLesson={handleTryLesson}
        />
      </div>
    </SymbolNavPendingProvider>
  );
}
