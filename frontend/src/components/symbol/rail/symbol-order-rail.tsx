"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  getBoundStrategyId,
  setBoundStrategyId,
} from "@/components/symbol/plan/symbol-plan-binding";

import { SymbolRailGuide } from "@/components/symbol/rail/symbol-rail-guide";
import {
  SymbolRailTabs,
  type RailTab,
} from "@/components/symbol/rail/symbol-rail-tabs";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { RailPanelSkeleton } from "@/components/ui/panel-skeleton";
import { SYMBOL_PAGE_PANEL_NAMESPACES } from "@/i18n/symbol-page-namespaces";
import type { AssetType } from "@/lib/types";

const PLAN_I18N = ["strategies"] as const satisfies readonly (
  typeof SYMBOL_PAGE_PANEL_NAMESPACES
)[number][];

export type { RailTab };

const SymbolPlanPanel = dynamic(
  () =>
    import("@/components/symbol/plan/symbol-plan-panel").then((m) => ({
      default: m.SymbolPlanPanel,
    })),
  { ssr: false, loading: () => <RailPanelSkeleton rows={6} /> },
);

const SymbolReviewRail = dynamic(
  () =>
    import("@/components/symbol/rail/symbol-review-rail").then((m) => ({
      default: m.SymbolReviewRail,
    })),
  { ssr: false, loading: () => <RailPanelSkeleton rows={5} /> },
);

const SymbolRailMarket = dynamic(
  () =>
    import("@/components/symbol/rail/symbol-rail-market").then((m) => ({
      default: m.SymbolRailMarket,
    })),
  { ssr: false, loading: () => <RailPanelSkeleton rows={8} /> },
);

type Props = {
  symbol: string;
  assetType: AssetType;
  isIndex?: boolean;
  /** Notify quote bar of bound strategy name (+ id for trade drawer). */
  onBoundStrategyChange?: (
    name: string | null,
    id?: string | null,
  ) => void;
  /** Increment to force Plan tab (e.g. quote bar rule badge). */
  focusPlanToken?: number;
  /** Increment to force Review tab (post-submit CTA). */
  focusReviewToken?: number;
  /** Highlight this order id in the review rail. */
  highlightOrderId?: string | null;
  /** Open trade in parent drawer (side icon / plan CTA). */
  onRequestOrder?: () => void;
  /** Close trade dock (rail guide leaves order step). */
  onCloseOrder?: () => void;
  /** Controlled tab (H5 quick actions). */
  tab?: RailTab;
  onTabChange?: (tab: RailTab) => void;
  /** Hide plan|review|market strip when parent owns navigation. */
  hideTabList?: boolean;
  /** H5 full-screen page: only 计划 / 复盘 (行情 content lives under the chart). */
  planReviewOnly?: boolean;
  /** Natural height for an outer scroll parent (no nested RailScroll). */
  embedInScroll?: boolean;
};

function RailScroll({
  children,
  embed,
}: {
  children: ReactNode;
  embed?: boolean;
}) {
  if (embed) {
    return <div className="flex flex-col">{children}</div>;
  }
  return (
    <div className="aw-rail-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain qt-scroll">
      <div className="flex min-h-full flex-1 flex-col">{children}</div>
    </div>
  );
}

/** Plan-first (PRD): market depth is opt-in, not the critical path. */
function defaultTab(): RailTab {
  return "plan";
}

export function SymbolOrderRail({
  symbol,
  assetType,
  isIndex = false,
  onBoundStrategyChange,
  focusPlanToken = 0,
  focusReviewToken = 0,
  highlightOrderId = null,
  onRequestOrder,
  onCloseOrder,
  tab: tabProp,
  onTabChange,
  hideTabList = false,
  embedInScroll = false,
  planReviewOnly = false,
}: Props) {
  const t = useTranslations("symbolRail");
  const showMarket = !planReviewOnly && assetType !== "crypto" && !isIndex;
  const controlled = tabProp !== undefined;
  const [innerTab, setInnerTab] = useState<RailTab>(() => defaultTab());
  const tab = controlled ? tabProp : innerTab;
  const setTab = useCallback(
    (next: RailTab) => {
      if (!controlled) setInnerTab(next);
      onTabChange?.(next);
    },
    [controlled, onTabChange],
  );
  const [strategyId, setStrategyId] = useState<string | null>(null);
  const [nameById, setNameById] = useState<Record<string, string>>({});

  const canOrder = !isIndex && Boolean(onRequestOrder);
  const goOrder = useCallback(() => {
    onRequestOrder?.();
  }, [onRequestOrder]);
  const leaveOrder = useCallback(() => {
    onCloseOrder?.();
  }, [onCloseOrder]);
  const goPlan = useCallback(() => setTab("plan"), [setTab]);
  const goReview = useCallback(() => setTab("review"), [setTab]);


  useEffect(() => {
    if (focusPlanToken <= 0) return;
    setTab("plan");
  }, [focusPlanToken, setTab]);

  useEffect(() => {
    if (focusReviewToken <= 0) return;
    setTab("review");
  }, [focusReviewToken, setTab]);

  const identityRef = useRef({ symbol, assetType });
  useEffect(() => {
    const prev = identityRef.current;
    const switched =
      prev.symbol !== symbol || prev.assetType !== assetType;
    identityRef.current = { symbol, assetType };
    const bound = getBoundStrategyId(assetType, symbol);
    setStrategyId(bound);
    if (switched) {
      if (!controlled) setInnerTab(defaultTab());
      onBoundStrategyChange?.(null, bound);
    } else if (bound) {
      onBoundStrategyChange?.(null, bound);
    }
  }, [symbol, assetType, controlled, onBoundStrategyChange]);


  useEffect(() => {
    if (!showMarket && tab === "market") setTab("plan");
  }, [showMarket, tab, setTab]);

  const handleStrategyIdChange = useCallback(
    (id: string | null, name?: string | null) => {
      setBoundStrategyId(assetType, symbol, id);
      setStrategyId(id);
      if (!id) {
        onBoundStrategyChange?.(null, null);
        return;
      }
      if (name) {
        setNameById((m) => ({ ...m, [id]: name }));
        onBoundStrategyChange?.(name, id);
      } else {
        onBoundStrategyChange?.(null, id);
      }
    },
    [onBoundStrategyChange, assetType, symbol],
  );

  const railOptions: { value: RailTab; label: string }[] = [
    ...(showMarket
      ? ([{ value: "market" as const, label: t("market") }] as const)
      : []),
    { value: "plan", label: t("plan") },
    { value: "review", label: t("review") },
  ];

  return (
    <div
      className={
        embedInScroll
          ? "flex flex-col bg-[var(--aw-canvas)]"
          : "flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--aw-canvas)]"
      }
    >
      {hideTabList ? null : (
        <SymbolRailTabs
          value={tab}
          options={railOptions}
          onChange={setTab}
        />
      )}

      {hideTabList ? null : (
        <SymbolRailGuide
          onGoPlan={goPlan}
          canOrder={canOrder}
          onGoOrder={canOrder ? goOrder : undefined}
          onLeaveOrder={canOrder ? leaveOrder : undefined}
          onGoReview={goReview}
        />
      )}

      {tab === "market" && showMarket ? (
        <RailScroll embed={embedInScroll} key="market">
          <div className="aw-rail-pane-enter flex min-h-0 flex-1 flex-col">
            <SymbolRailMarket symbol={symbol} assetType={assetType} />
          </div>
        </RailScroll>
      ) : null}

      {tab === "plan" ? (
        <RailScroll embed={embedInScroll} key="plan">
          <div className="aw-rail-pane-enter flex min-h-0 flex-1 flex-col">
            <LazyMergeMessages
              namespaces={PLAN_I18N}
              fallback={<RailPanelSkeleton rows={6} />}
            >
              <SymbolPlanPanel
                symbol={symbol}
                assetType={assetType}
                strategyId={strategyId}
                onStrategyIdChange={handleStrategyIdChange}
                onGoOrder={isIndex ? undefined : () => onRequestOrder?.()}
              />
            </LazyMergeMessages>
          </div>
        </RailScroll>
      ) : null}

      {tab === "review" ? (
        <RailScroll embed={embedInScroll} key="review">
          <div className="aw-rail-pane-enter flex min-h-0 flex-1 flex-col">
            <SymbolReviewRail
              symbol={symbol}
              assetType={assetType}
              strategyNameById={nameById}
              boundStrategyId={strategyId}
              highlightOrderId={highlightOrderId}
              onOpenPlan={goPlan}
            />
          </div>
        </RailScroll>
      ) : null}
    </div>
  );
}
