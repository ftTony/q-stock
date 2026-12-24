"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSession } from "@/lib/auth/react";
import { useLocale, useTranslations } from "next-intl";
import type { EarningsMetric } from "@/components/market/earnings-panel";
import type { NewsFeedTab } from "@/components/symbol/dock/symbol-dock-news-panel";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import { useStackBottomResize } from "@/components/symbol/hooks/use-stack-bottom-resize";
import { SymbolStackBottomPanes } from "@/components/symbol/page/symbol-stack-bottom-panes";
import type {
  CommentRow,
  NewsRow,
  PressRow,
} from "@/components/symbol/tabs/symbol-tabs-panel";
import type { CompanyOfficer, CompanyProfile } from "@/lib/company";
import type { EarningsStatement } from "@/lib/earnings/types";
import type {
  EarningsCalendarRow,
  EarningsSurprise,
} from "@/components/market/earnings-panel";
import { markPrice } from "@/lib/market/extended-hours";
import { localizedNameFromQuote } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";
import { subscribeSymbolShortcut } from "@/lib/shortcuts/bus";
import {
  stackBottomTabsForAsset,
  type StackBottomTab,
} from "@/components/symbol/page/symbol-stack-bottom-tabs";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { useCustomIndicatorEditorStore } from "@/stores/custom-indicator-editor-store";

export type { StackBottomTab };

/** Soft keep-alive candidates (heavy remount cost). Cap via LRU. */
const SOFT_KEEP: ReadonlySet<StackBottomTab> = new Set([
  "news",
  "trade",
  "ai",
  "script",
]);
const SOFT_KEEP_MAX = 3;

type Props = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  boundStrategyId: string | null;
  boundRuleName: string | null;
  onOpenPlan: () => void;
  onOpenSymbolReview?: (orderId?: string | null) => void;
  onOpenAi: () => void;
  onOpenTrade?: () => void;
  indicatorFlags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
  tab: StackBottomTab;
  onTabChange: (tab: StackBottomTab) => void;
  onNewsFeedTabChange: (tab: NewsFeedTab) => void;
  news: NewsRow[];
  press: PressRow[];
  comments: CommentRow[];
  commentText: string;
  onCommentTextChange: (v: string) => void;
  onPostComment: (e: FormEvent) => void;
  onDeleteComment: (id: string) => void;
  commentBusy: boolean;
  canComment: boolean;
  currentUserId?: string;
  tabLoading: boolean;
  newsReady?: boolean;
  pressReady?: boolean;
  degraded: boolean;
  earnings: EarningsSurprise[];
  earningsUpcoming: EarningsCalendarRow[];
  earningsRecent: EarningsCalendarRow[];
  earningsMetrics: EarningsMetric[];
  earningsStatement: EarningsStatement | null;
  earningsBalance: EarningsStatement | null;
  earningsCashflow: EarningsStatement | null;
  earningsLoading: boolean;
  company: CompanyProfile | null;
  officers: CompanyOfficer[];
};

function softKeepId(tab: StackBottomTab): StackBottomTab | null {
  if (tab === "press") return "news";
  if (SOFT_KEEP.has(tab)) return tab;
  return null;
}

/** Desktop stack layout: resizable bottom tab strip + content. */
export function SymbolStackBottomPanel({
  symbol,
  assetType,
  isIndex,
  boundStrategyId,
  boundRuleName,
  onOpenPlan,
  onOpenSymbolReview,
  onOpenAi,
  onOpenTrade,
  indicatorFlags,
  onFlagToggle,
  tab,
  onTabChange,
  onNewsFeedTabChange,
  news,
  press,
  comments,
  commentText,
  onCommentTextChange,
  onPostComment,
  onDeleteComment,
  commentBusy,
  canComment,
  currentUserId,
  tabLoading,
  newsReady = false,
  pressReady = false,
  degraded,
  earnings,
  earningsUpcoming,
  earningsRecent,
  earningsMetrics,
  earningsStatement,
  earningsBalance,
  earningsCashflow,
  earningsLoading,
  company,
  officers,
}: Props) {
  const t = useTranslations("symbolLayout");
  const tCommon = useTranslations("common");
  const tComments = useTranslations("comments");
  const tTrading = useTranslations("trading");
  const tEarn = useTranslations("earnings");
  const locale = useLocale();
  const { quote } = useLiveSymbolQuote(symbol, assetType);
  const lastPrice = markPrice(quote);
  const percentChange = quote?.percentChange ?? null;
  const quoteName = localizedNameFromQuote(quote, locale) ?? null;
  const bid = quote?.bid ?? null;
  const ask = quote?.ask ?? null;
  const { data: session, status: authStatus } = useSession();
  const tradeAuthed = authStatus === "authenticated" && Boolean(session?.user);
  const bottom = useStackBottomResize();
  const scriptEditorOpen = useCustomIndicatorEditorStore((s) => s.open);
  const scriptFocusSeq = useCustomIndicatorEditorStore((s) => s.focusSeq);

  const items = useMemo(
    () => stackBottomTabsForAsset(assetType, isIndex),
    [assetType, isIndex],
  );
  const active = items.some((x) => x.id === tab) ? tab : items[0]?.id ?? "news";

  const [kept, setKept] = useState<StackBottomTab[]>(["news"]);

  useEffect(() => {
    setKept(["news"]);
  }, [symbol, assetType]);

  useEffect(() => {
    const id = softKeepId(active);
    if (!id) return;
    setKept((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(
        0,
        SOFT_KEEP_MAX,
      );
      if (
        next.length === prev.length &&
        next.every((x, i) => x === prev[i])
      ) {
        return prev;
      }
      return next;
    });
  }, [active]);

  /** External openPlan / openTrade / review while collapsed → show content. */
  useEffect(() => {
    if (bottom.collapsed) bottom.expand();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- expand on tab change only
  }, [active]);

  const scriptTabAvailable = items.some((x) => x.id === "script");
  const lastScriptFocusRef = useRef(0);

  /** Indicator library → open script editor: jump to script tab + expand. */
  useEffect(() => {
    if (!scriptEditorOpen || !scriptTabAvailable) return;
    if (lastScriptFocusRef.current === scriptFocusSeq && tab === "script") {
      if (bottom.collapsed) bottom.expand();
      return;
    }
    lastScriptFocusRef.current = scriptFocusSeq;
    if (tab !== "script") onTabChange("script");
    if (bottom.collapsed) bottom.expand();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to editor open / refocus
  }, [scriptEditorOpen, scriptFocusSeq, scriptTabAvailable, tab]);

  useEffect(() => {
    return subscribeSymbolShortcut((cmd) => {
      if (cmd === "toggleStackBottom") bottom.toggleCollapsed();
    });
  }, [bottom.toggleCollapsed]);

  const mountNews =
    active === "news" || active === "press" || kept.includes("news");
  const mountTrade = active === "trade" || kept.includes("trade");
  const mountAi = active === "ai" || kept.includes("ai");
  const mountScript = active === "script" || kept.includes("script");

  return (
    <div
      className="aw-stack-bottom flex shrink-0 flex-col overflow-hidden bg-[var(--aw-canvas)]"
      style={{ height: bottom.height }}
      data-resizing={bottom.dragging ? "true" : undefined}
      data-collapsed={bottom.collapsed ? "true" : undefined}
    >
      <button
        type="button"
        className="aw-stack-bottom-resizer"
        aria-label={t("resizeBottom")}
        data-dragging={bottom.dragging ? "true" : undefined}
        onPointerDown={bottom.onResizeStart}
      />

      <div
        className="aw-stack-tablist flex shrink-0 items-stretch border-b border-[var(--aw-hairline,var(--border))]"
        role="tablist"
        aria-label={t("presetStack")}
      >
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto qt-scroll">
          {items.map((item) => {
            const selected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-active={selected ? "true" : undefined}
                onClick={() => {
                  if (bottom.collapsed) bottom.expand();
                  onTabChange(item.id);
                  if (item.id === "news" || item.id === "press") {
                    onNewsFeedTabChange(item.id);
                  }
                }}
                className="aw-tab aw-stack-tab shrink-0"
              >
                {t(item.labelKey)}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="aw-stack-collapse-btn"
          aria-expanded={!bottom.collapsed}
          aria-label={
            bottom.collapsed ? t("expandBottom") : t("collapseBottom")
          }
          title={bottom.collapsed ? t("expandBottom") : t("collapseBottom")}
          onClick={bottom.toggleCollapsed}
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden
          >
            {bottom.collapsed ? (
              <path
                d="M6 14.5L12 8.5l6 6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M6 9.5L12 15.5l6-6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Keep panes mounted while collapsed — avoid trade/AI remount cost. */}
      <div
        className={
          bottom.collapsed
            ? "hidden"
            : "flex min-h-0 flex-1 flex-col overflow-hidden"
        }
        aria-hidden={bottom.collapsed || undefined}
      >
        <SymbolStackBottomPanes
          active={active}
          mountNews={mountNews}
          mountTrade={mountTrade}
          mountAi={mountAi}
          symbol={symbol}
          assetType={assetType}
          isIndex={isIndex}
          quote={quote}
          lastPrice={lastPrice}
          percentChange={percentChange}
          quoteName={quoteName}
          bid={bid}
          ask={ask}
          boundStrategyId={boundStrategyId}
          boundRuleName={boundRuleName}
          onOpenPlan={onOpenPlan}
          onOpenSymbolReview={onOpenSymbolReview}
          onOpenAi={onOpenAi}
          onOpenTrade={onOpenTrade}
          onNewsFeedTabChange={onNewsFeedTabChange}
          news={news}
          press={press}
          comments={comments}
          commentText={commentText}
          onCommentTextChange={onCommentTextChange}
          onPostComment={onPostComment}
          onDeleteComment={onDeleteComment}
          commentBusy={commentBusy}
          canComment={canComment}
          currentUserId={currentUserId}
          tabLoading={tabLoading}
          newsReady={newsReady}
          pressReady={pressReady}
          degraded={degraded}
          earnings={earnings}
          earningsUpcoming={earningsUpcoming}
          earningsRecent={earningsRecent}
          earningsMetrics={earningsMetrics}
          earningsStatement={earningsStatement}
          earningsBalance={earningsBalance}
          earningsCashflow={earningsCashflow}
          earningsLoading={earningsLoading}
          company={company}
          officers={officers}
          tradeAuthed={tradeAuthed}
          authStatus={authStatus}
          loadingLabel={tCommon("loading")}
          degradedLabel={tCommon("degraded")}
          errorLabel={tCommon("error")}
          cryptoNaLabel={tEarn("cryptoNa")}
          loginTitle={tTrading("loginTitle")}
          loginBody={tTrading("loginBody")}
          loginHint={tTrading("loginHint")}
          commentsPlaceholder={tComments("placeholder")}
          commentsPost={tComments("post")}
          commentsEmpty={tComments("empty")}
          commentsDelete={tComments("delete")}
          indicatorFlags={indicatorFlags}
          onFlagToggle={onFlagToggle}
          mountScript={mountScript}
        />
      </div>
    </div>
  );
}
