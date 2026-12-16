"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import {
  SymbolSideScriptDockStrip,
  SymbolWatchlistPanel,
  SymbolStackBottomPanel,
  SymbolSideTradeDeskStrip,
} from "@/components/symbol/page/symbol-page-dynamics";
import { SymbolWorkbenchTopbar } from "@/components/symbol/page/symbol-workbench-topbar";
import { SymbolWorkbenchMainGrid } from "@/components/symbol/page/symbol-workbench-main-grid";
import type { StackBottomTab } from "@/components/symbol/page/symbol-stack-bottom-tabs";
import { SymbolNavPendingOverlay } from "@/components/symbol/page/symbol-nav-pending";
import type {
  SymbolLayoutPrefs,
  LayoutModuleKey,
  LayoutMode,
} from "@/components/symbol/hooks/use-symbol-layout-prefs";
import type { SideIconId } from "@/components/symbol/rail/symbol-side-icon-rail";
import type { useSymbolPage } from "@/components/symbol/hooks/use-symbol-page";
import type { useSymbolWorkbenchPanels } from "@/components/symbol/hooks/use-symbol-workbench-panels";
import type { useRailResize } from "@/components/symbol/hooks/use-rail-resize";
import type { useWatchlistResize } from "@/components/symbol/hooks/use-watchlist-resize";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-types";
import { useDeferredReady } from "@/hooks/use-deferred-ready";
import type { AssetType } from "@/lib/types";
import { canEnableIndicator } from "@/components/charts/indicators/chart-indicator-catalog";
import { useCustomIndicatorEditorStore } from "@/stores/custom-indicator-editor-store";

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

  /** Side layout: script-only bottom strip (stack uses bottom「脚本」tab). */
  const scriptEditorOpen = useCustomIndicatorEditorStore((st) => st.open);

  useEffect(() => {
    if (!isDesktop || isStack || !scriptEditorOpen) return;
    if (p.sideTradeDeskOpen) p.setSideTradeDeskOpen(false);
    if (s.tab !== "chart") s.setTab("chart");
  }, [
    isDesktop,
    isStack,
    scriptEditorOpen,
    p.sideTradeDeskOpen,
    p.setSideTradeDeskOpen,
    s.tab,
    s.setTab,
  ]);

  const sideScriptDock =
    isDesktop && !isStack && scriptEditorOpen ? (
      <SymbolSideScriptDockStrip
        flags={s.flags}
        onFlagToggle={onFlagToggle}
      />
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
            newsFeedTab={newsFeedTab}
            openOrderTicket={openOrderTicket}
            openPlan={openPlan}
            openSymbolReview={openSymbolReview}
            onSideSelect={onSideSelect}
            onToggleWatchlist={onToggleWatchlist}
            aboutLabel={aboutLabel}
            onOpenAbout={onOpenAbout}
            stackBelow={stackBelow}
            sideScriptDock={sideScriptDock}
            railReady={railReady}
            sideIconsReady={sideIconsReady}
          />
        </div>
      </div>
    </div>
  );
}
