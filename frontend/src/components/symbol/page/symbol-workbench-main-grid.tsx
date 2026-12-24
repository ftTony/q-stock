"use client";

import type { FormEvent, ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  SymbolDesktopRail,
  SymbolSideIconRail,
} from "@/components/symbol/page/symbol-page-dynamics";
import { SymbolH5BelowSlot } from "@/components/symbol/page/symbol-h5-below-slot";
import { SymbolPageTabs } from "@/components/symbol/page/symbol-page-tabs";
import { SymbolQuoteBar } from "@/components/symbol/quote/symbol-quote-bar";
import { SymbolMobileQuickActions } from "@/components/symbol/mobile/symbol-mobile-quick-actions";
import { SymbolDesktopRailSkeleton } from "@/components/symbol/rail/symbol-desktop-rail-skeleton";
import type { SymbolLayoutPrefs } from "@/components/symbol/hooks/use-symbol-layout-prefs";
import type { SideIconId } from "@/components/symbol/rail/symbol-side-icon-rail";
import type { RailToolId } from "@/components/symbol/rail/symbol-rail-tool-host";
import type { useSymbolPage } from "@/components/symbol/hooks/use-symbol-page";
import type { useSymbolWorkbenchPanels } from "@/components/symbol/hooks/use-symbol-workbench-panels";
import type { useRailResize } from "@/components/symbol/hooks/use-rail-resize";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-types";
import type { AssetType } from "@/lib/types";

type SymbolPageState = ReturnType<typeof useSymbolPage>;
type Panels = ReturnType<typeof useSymbolWorkbenchPanels>;
type Rail = ReturnType<typeof useRailResize>;
type TabItem = { id: SymbolTab; label: string };

export type SymbolWorkbenchMainGridProps = {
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
  newsFeedTab: "news" | "press";
  openOrderTicket: () => void;
  openPlan: () => void;
  openSymbolReview: (orderId?: string | null) => void;
  onSideSelect: (id: SideIconId) => void;
  onToggleWatchlist: () => void;
  aboutLabel: string;
  onOpenAbout: () => void;
  stackBelow: ReactNode;
  sideScriptDock: ReactNode;
  railReady: boolean;
  sideIconsReady: boolean;
};

/** Quote + chart/stack column + rail — kept separate so body stays under 500 lines. */
export function SymbolWorkbenchMainGrid({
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
  sideScriptDock,
  railReady,
  sideIconsReady,
}: SymbolWorkbenchMainGridProps) {
  const tTrading = useTranslations("trading");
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
              !isDesktop ||
              isStack ||
              Boolean(p.sideTradeDeskOpen) ||
              // Pin chart when script strip is a sibling so the plot yields height.
              Boolean(sideScriptDock)
            }
            aboveChartSlot={h5AboveSlot}
            h5FullPageTab={!isDesktop}
            belowChartSlot={
              isStack
                ? stackBelow
                : isDesktop
                  ? p.sideTradeDeskOpen && !isIndex
                    ? stackBelow
                    : null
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
          {/*
            Side script strip must be a sibling of the chart surface — nesting it
            in belowChartSlot sits inside overflow:hidden and often gets clipped.
          */}
          {!isStack ? sideScriptDock : null}
        </div>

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
