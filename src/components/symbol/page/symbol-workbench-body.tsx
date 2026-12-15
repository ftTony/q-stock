"use client";

import type { CSSProperties, FormEvent, ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  SymbolDesktopRail,
  SymbolSideIconRail,
  SymbolWatchlistPanel,
  SymbolStackBottomPanel,
  SymbolSideTradeDeskStrip,
} from "@/components/symbol/page/symbol-page-dynamics";
import { SymbolH5BelowSlot } from "@/components/symbol/page/symbol-h5-below-slot";
import { SymbolWorkbenchTopbar } from "@/components/symbol/page/symbol-workbench-topbar";
import type { StackBottomTab } from "@/components/symbol/page/symbol-stack-bottom-tabs";
import { SymbolPageTabs } from "@/components/symbol/page/symbol-page-tabs";
import { SymbolNavPendingOverlay } from "@/components/symbol/page/symbol-nav-pending";
import { SymbolQuoteBar } from "@/components/symbol/quote/symbol-quote-bar";
import { SymbolMobileQuickActions } from "@/components/symbol/mobile/symbol-mobile-quick-actions";
import { SymbolDesktopRailSkeleton } from "@/components/symbol/rail/symbol-desktop-rail-skeleton";
import type { SymbolLayoutPrefs, LayoutModuleKey, LayoutMode } from "@/components/symbol/hooks/use-symbol-layout-prefs";
import type { SideIconId } from "@/components/symbol/rail/symbol-side-icon-rail";
import type { RailToolId } from "@/components/symbol/rail/symbol-rail-tool-host";
import type { useSymbolPage } from "@/components/symbol/hooks/use-symbol-page";
import type { useSymbolWorkbenchPanels } from "@/components/symbol/hooks/use-symbol-workbench-panels";
import type { useRailResize } from "@/components/symbol/hooks/use-rail-resize";
import type { useWatchlistResize } from "@/components/symbol/hooks/use-watchlist-resize";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-types";
import { useDeferredReady } from "@/hooks/use-deferred-ready";
import type { AssetType } from "@/lib/types";
import { canEnableIndicator } from "@/components/charts/indicators/chart-indicator-catalog";

type SymbolPageState = ReturnType<typeof useSymbolPage>;
type Panels = ReturnType<typeof useSymbolWorkbenchPanels>;
type Rail = ReturnType<typeof useRailResize>;
type Watch = ReturnType<typeof useWatchlistResize>;

type TabItem = { id: SymbolTab; label: string };

type Props = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  isDesktop: boolean;
  isStack: boolean;
  layoutPrefs: SymbolLayoutPrefs;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onModuleChange: (key: LayoutModuleKey, value: boolean) => void;
  onResetLayout: () => void;
  s: SymbolPageState;
  p: Panels;
  rail: Rail;
  watch: Watch;
  setWatchOpen: (next: boolean | ((v: boolean) => boolean)) => void;
  setRailOpen: (next: boolean | ((v: boolean) => boolean)) => void;
  panelTab: SymbolTab;
  desktopQuoteTabs: TabItem[];
  mobileMoreTabs: TabItem[];
  chartSlot: ReactNode;
  marketCap: number | null;
  stackTab: StackBottomTab;
  setStackTab: (tab: StackBottomTab) => void;
  stackKey: number;
  newsFeedTab: "news" | "press";
  /** Desk CTA / plan go-order → ticket dock. */
  openOrderTicket: () => void;
  openPlan: () => void;
  openSymbolReview: (orderId?: string | null) => void;
  onSideSelect: (id: SideIconId) => void;
  onToggleWatchlist: () => void;
  aboutLabel: string;
  onOpenAbout: () => void;
  resizing: boolean;
};

/** Desktop/H5 workbench chrome: watchlist + quote + chart/stack + rail. */
export function SymbolWorkbenchBody({
  symbol,
  assetType,
  isIndex,
  isDesktop,
  isStack,
  layoutPrefs,
  onLayoutModeChange,
  onModuleChange,
  onResetLayout,
  s,
  p,
  rail,
  watch,
  setWatchOpen,
  setRailOpen,
  panelTab,
  desktopQuoteTabs,
  mobileMoreTabs,
  chartSlot,
  marketCap,
  stackTab,
  setStackTab,
  stackKey,
  newsFeedTab,
  openOrderTicket,
  openPlan,
  openSymbolReview,
  onSideSelect,
  onToggleWatchlist,
  aboutLabel,
  onOpenAbout,
  resizing,
}: Props) {
  // First paint: quote + candles own the wire. Watchlist fan-out + rail
  // strategies wake after idle so they do not starve the chart request.
  // Latch across recent-tab remounts — do not re-skeleton for 2s every switch.
  const secondaryReady = useDeferredReady(2200, isDesktop, "aw-secondary");
  const railReady = useDeferredReady(
    2200,
    isDesktop && rail.open,
    "aw-rail",
  );
  const sideIconsReady = useDeferredReady(
    1600,
    isDesktop && !isStack,
    "aw-side-icons",
  );

  const onFlagToggle = (key: string) => {
    s.setFlags((f) => {
      const turningOn = !f[key];
      if (turningOn) {
        const enabled = new Set(Object.keys(f).filter((k) => f[k]));
        if (!canEnableIndicator(enabled, key)) return f;
      }
      return { ...f, [key]: !f[key] };
    });
  };

  const stackBelow = isStack ? (
    <SymbolStackBottomPanel
      key={stackKey}
      symbol={symbol}
      assetType={assetType}
      isIndex={isIndex}
      boundStrategyId={p.boundStrategyId}
      boundRuleName={p.boundRuleName}
      onOpenPlan={openPlan}
      onOpenSymbolReview={openSymbolReview}
      onOpenAi={() => {
        p.setAiOpen(true);
        p.closeDock();
      }}
      onOpenTrade={isIndex ? undefined : openOrderTicket}
      indicatorFlags={s.flags}
      onFlagToggle={onFlagToggle}
      tab={stackTab}
      onTabChange={setStackTab}
      onNewsFeedTabChange={(tab) => s.setTab(tab)}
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
      tabLoading={s.tabLoading}
      newsReady={s.newsReady}
      pressReady={s.pressReady}
      degraded={s.degraded}
      earnings={s.earnings}
      earningsUpcoming={s.earningsUpcoming}
      earningsRecent={s.earningsRecent}
      earningsMetrics={s.earningsMetrics}
      earningsStatement={s.earningsStatement}
      earningsBalance={s.earningsBalance}
      earningsCashflow={s.earningsCashflow}
      earningsLoading={s.earningsLoading}
      company={s.company}
      officers={s.officers}
    />
  ) : isDesktop && p.sideTradeDeskOpen && !isIndex ? (
    <SymbolSideTradeDeskStrip symbol={symbol} assetType={assetType} />
  ) : null;

  return (
    <div
      className="aw-symbol-shell relative flex min-h-0 flex-1 overflow-hidden"
      data-resizing={resizing ? "true" : undefined}
      data-layout-mode={isDesktop ? layoutPrefs.layoutMode : undefined}
      style={
        {
          ["--aw-rail-width"]: `${rail.width}px`,
          ["--aw-watchlist-width"]: `${watch.width}px`,
        } as CSSProperties
      }
    >
      {/* Desktop only — H5 hides the pane via CSS but still paid the chunk;
          skip mount on mobile so quote + candles own the wire. */}
      {isDesktop && watch.open ? (
        <>
          <SymbolWatchlistPanel
            currentSymbol={symbol}
            currentAssetType={assetType}
            onCollapse={() => setWatchOpen(false)}
            quotesEnabled={secondaryReady}
          />
          <button
            type="button"
            className="aw-watchlist-resizer"
            aria-label={s.t("resizeWatchlist")}
            data-dragging={watch.dragging ? "true" : undefined}
            onPointerDown={watch.onResizeStart}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                e.preventDefault();
                watch.nudgeWidth(12);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                watch.nudgeWidth(-12);
              }
            }}
          />
        </>
      ) : null}

      <div className="aw-workbench-main relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Topbar stays above the soft-nav veil — dimming tabs/marquee reads as flicker. */}
        <SymbolWorkbenchTopbar
          symbol={symbol}
          assetType={assetType}
          layoutPrefs={layoutPrefs}
          onLayoutModeChange={onLayoutModeChange}
          onModuleChange={onModuleChange}
          onResetLayout={onResetLayout}
          showWatchlistExpand={isDesktop && !watch.open}
          onExpandWatchlist={
            isDesktop ? () => setWatchOpen(true) : undefined
          }
        />
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <SymbolNavPendingOverlay label={s.tCommon("loading")} />
          {/* Single MainGrid so side↔stack does not remount CandleChart. */}
          <SymbolWorkbenchMainGrid
            symbol={symbol}
            assetType={assetType}
            isIndex={isIndex}
            isDesktop={isDesktop}
            isStack={isStack}
            layoutPrefs={layoutPrefs}
            s={s}
            p={p}
            rail={rail}
            setRailOpen={setRailOpen}
            panelTab={panelTab}
            desktopQuoteTabs={desktopQuoteTabs}
            mobileMoreTabs={mobileMoreTabs}
            chartSlot={chartSlot}
            marketCap={marketCap}
            stackKey={stackKey}
            newsFeedTab={newsFeedTab}
            openOrderTicket={openOrderTicket}
            openPlan={openPlan}
            openSymbolReview={openSymbolReview}
            onSideSelect={onSideSelect}
            onToggleWatchlist={onToggleWatchlist}
            aboutLabel={aboutLabel}
            onOpenAbout={onOpenAbout}
            stackBelow={stackBelow}
            railReady={railReady}
            sideIconsReady={sideIconsReady}
          />
        </div>
      </div>
    </div>
  );
}

type MainGridProps = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  isDesktop: boolean;
  isStack: boolean;
  layoutPrefs: SymbolLayoutPrefs;
  s: SymbolPageState;
  p: Panels;
  rail: Rail;
  setRailOpen: (next: boolean | ((v: boolean) => boolean)) => void;
  panelTab: SymbolTab;
  desktopQuoteTabs: TabItem[];
  mobileMoreTabs: TabItem[];
  chartSlot: ReactNode;
  marketCap: number | null;
  stackKey: number;
  newsFeedTab: "news" | "press";
  openOrderTicket: () => void;
  openPlan: () => void;
  openSymbolReview: (orderId?: string | null) => void;
  onSideSelect: (id: SideIconId) => void;
  onToggleWatchlist: () => void;
  aboutLabel: string;
  onOpenAbout: () => void;
  stackBelow: ReactNode;
  railReady: boolean;
  sideIconsReady: boolean;
};

function SymbolWorkbenchMainGrid({
  symbol,
  assetType,
  isIndex,
  isDesktop,
  isStack,
  layoutPrefs,
  s,
  p,
  rail,
  setRailOpen,
  panelTab,
  desktopQuoteTabs,
  mobileMoreTabs,
  chartSlot,
  marketCap,
  newsFeedTab,
  openOrderTicket,
  openPlan,
  openSymbolReview,
  onSideSelect,
  onToggleWatchlist,
  aboutLabel,
  onOpenAbout,
  stackBelow,
  railReady,
  sideIconsReady,
}: MainGridProps) {
  const tTrading = useTranslations("trading");
  // H5 rhythm: tabs → quote stats → chart → below-chart panes (Futu-style).
  // Desktop side: quote bar hosts Chart/Derivatives/Fundamentals.
  // Desktop stack: those tabs live in the bottom strip; quote stays slim.
  const h5AboveSlot = !isDesktop ? (
    <SymbolMobileQuickActions
      segment={p.mobileSegment}
      tabs={mobileMoreTabs}
      onSelectSegment={p.onMobileSegment}
    />
  ) : null;
  const showQuoteTabs = isDesktop && !isStack;
  const railTool: RailToolId | null =
    !isStack && isDesktop
      ? p.sideTradeDeskOpen && !isIndex
        ? "trade"
        : p.aiOpen
          ? "ai"
          : p.dock === "news"
            ? "news"
            : p.dock === "comments"
              ? "comments"
              : null
      : null;
  const onCloseRailTool = () => {
    p.closeDock();
    p.setSideTradeDeskOpen(false);
    p.setAiOpen(false);
  };
  return (
    <>
        <div className="shrink-0">
          <SymbolQuoteBar
            symbol={symbol}
            assetType={assetType}
            boundRuleName={p.boundRuleName}
            onOpenPlan={openPlan}
            onOpenTrade={isIndex ? undefined : openOrderTicket}
            tradeButtonLabel={tTrading("deskOpenTicket")}
            tabs={showQuoteTabs ? desktopQuoteTabs : undefined}
            tab={showQuoteTabs ? panelTab : undefined}
            onTabChange={
              showQuoteTabs
                ? (id) => {
                    p.setAiOpen(false);
                    p.setMobilePlanOpen(false);
                    if (id === "news" || id === "press") {
                      if (layoutPrefs.modules.newsDock) {
                        p.setDock("news");
                      }
                    } else p.setDock(null);
                    s.setTab(id);
                  }
                : undefined
            }
            aboutLabel={aboutLabel}
            onOpenAbout={onOpenAbout}
            showInlineStats={isDesktop && isStack}
          />
        </div>

        <div
          className="aw-workbench-grid relative min-h-0 flex-1 lg:overflow-hidden"
          data-resizing={rail.dragging ? "true" : undefined}
        >
          <div
            id="symbol-main-panel"
            role="tabpanel"
            aria-labelledby={
              isDesktop ? `symbol-quote-tab-${panelTab}` : undefined
            }
            className="aw-stack-y flex min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--aw-canvas)]"
          >
            <SymbolPageTabs
              s={s}
              tab={panelTab}
              chartSlot={chartSlot}
              chartPinned={
                !isDesktop || isStack || Boolean(p.sideTradeDeskOpen)
              }
              aboveChartSlot={h5AboveSlot}
              h5FullPageTab={!isDesktop}
              belowChartSlot={
                isStack || (isDesktop && p.sideTradeDeskOpen)
                  ? stackBelow
                  : isDesktop
                    ? null
                    : ({ secondary }) => (
                        <SymbolH5BelowSlot
                          secondary={secondary}
                          symbol={symbol}
                          assetType={assetType}
                          isIndex={isIndex}
                          metrics={s.earningsMetrics}
                          marketCap={marketCap}
                          segment={p.mobileSegment}
                        />
                      )
              }
              symbol={symbol}
              assetType={assetType}
              isIndex={isIndex}
            />
          </div>

          {/* Quote/plan rail stays in both layouts. Side-icon strip is side-only —
              stack already hosts trade/news/AI in the bottom tabs. */}
          {isDesktop && rail.open ? (
            railReady ? (
              <SymbolDesktopRail
                symbol={symbol}
                assetType={assetType}
                isIndex={isIndex}
                inWatchlist={s.inWatchlist}
                watchBusy={s.watchBusy}
                onToggleWatchlist={onToggleWatchlist}
                alertCondition={s.alertCondition}
                onAlertConditionChange={s.setAlertCondition}
                alertPrice={s.alertPrice}
                onAlertPriceChange={s.setAlertPrice}
                alertFrequency={s.alertFrequency}
                onAlertFrequencyChange={s.setAlertFrequency}
                alertBusy={s.alertBusy}
                alertMessage={s.alertMsg}
                onAlertSubmit={s.createAlert as (e: FormEvent) => void}
                metrics={s.earningsMetrics}
                marketCap={marketCap}
                focusPlanToken={p.planFocusKey}
                focusReviewToken={p.reviewFocusKey}
                highlightOrderId={p.highlightOrderId}
                onBoundStrategyChange={p.onBoundStrategyChange}
                onRequestOrder={isIndex ? undefined : openOrderTicket}
                onCloseOrder={onCloseRailTool}
                railTool={railTool}
                onCloseRailTool={onCloseRailTool}
                strategyId={p.boundStrategyId}
                strategyName={p.boundRuleName}
                onOpenAi={() => {
                  p.setAiOpen(true);
                  p.setSideTradeDeskOpen(false);
                  p.closeDock();
                }}
                onOpenPlan={openPlan}
                onOpenSymbolReview={openSymbolReview}
                newsFeedTab={newsFeedTab}
                onNewsFeedTabChange={(tab) => s.setTab(tab)}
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
                dragging={rail.dragging}
                onResizeStart={rail.onResizeStart}
                onResizeKeyNudge={rail.nudgeWidth}
              />
            ) : (
              <SymbolDesktopRailSkeleton />
            )
          ) : null}

          {isDesktop && !isStack && sideIconsReady ? (
            <SymbolSideIconRail
              active={p.sideIcon}
              onSelect={onSideSelect}
              railOpen={rail.open}
              onToggleRail={() => setRailOpen((v) => !v)}
              showNews={layoutPrefs.modules.newsDock}
            />
          ) : null}
        </div>
    </>
  );
}
