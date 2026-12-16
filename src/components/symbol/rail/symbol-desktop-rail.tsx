"use client";

import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslations } from "next-intl";
import type { AlertFrequency } from "@/components/alerts/alert-frequency-seg";
import type { NewsFeedTab } from "@/components/symbol/dock/symbol-dock-news-panel";
import { SymbolOrderRail } from "@/components/symbol/rail/symbol-order-rail";
import { SymbolRailQuoteIsland } from "@/components/symbol/rail/symbol-rail-quote-island";
import {
  SymbolRailToolHost,
  type RailToolId,
} from "@/components/symbol/rail/symbol-rail-tool-host";
import type { EarningsMetric } from "@/components/market/earnings-panel";
import type {
  CommentRow,
  NewsRow,
  PressRow,
} from "@/components/symbol/tabs/symbol-tabs-panel";
import type { AssetType } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  inWatchlist: boolean;
  watchBusy: boolean;
  onToggleWatchlist: () => void;
  alertCondition: "gte" | "lte";
  onAlertConditionChange: (v: "gte" | "lte") => void;
  alertPrice: string;
  onAlertPriceChange: (v: string) => void;
  alertFrequency: AlertFrequency;
  onAlertFrequencyChange: (v: AlertFrequency) => void;
  alertBusy: boolean;
  alertMessage: string | null;
  onAlertSubmit: (e: FormEvent) => void;
  metrics: EarningsMetric[];
  marketCap: number | null;
  focusPlanToken: number;
  focusReviewToken?: number;
  highlightOrderId?: string | null;
  onBoundStrategyChange: (name: string | null, id?: string | null) => void;
  onRequestOrder?: () => void;
  onCloseOrder?: () => void;
  /** Side layout: replace whole rail with trade/news/comments/AI. */
  railTool?: RailToolId | null;
  onCloseRailTool?: () => void;
  strategyId?: string | null;
  strategyName?: string | null;
  onOpenAi?: () => void;
  onOpenPlan?: () => void;
  onOpenSymbolReview?: (orderId?: string | null) => void;
  newsFeedTab?: NewsFeedTab;
  onNewsFeedTabChange?: (tab: NewsFeedTab) => void;
  news?: NewsRow[];
  press?: PressRow[];
  comments?: CommentRow[];
  commentText?: string;
  onCommentTextChange?: (v: string) => void;
  onPostComment?: (e: FormEvent) => void;
  onDeleteComment?: (id: string) => void;
  commentBusy?: boolean;
  canComment?: boolean;
  currentUserId?: string;
  commentsPlaceholder?: string;
  commentsPost?: string;
  commentsEmpty?: string;
  commentsDelete?: string;
  tabLoading?: boolean;
  newsReady?: boolean;
  pressReady?: boolean;
  degraded?: boolean;
  degradedLabel?: string;
  errorLabel?: string;
  loadingLabel?: string;
  dragging: boolean;
  onResizeStart: (e: ReactPointerEvent<HTMLElement>) => void;
  onResizeKeyNudge?: (delta: number) => void;
};

/** Desktop-only plan / quote rail (hidden under lg via CSS + parent gate). */
export function SymbolDesktopRail({
  symbol,
  assetType,
  isIndex,
  inWatchlist,
  watchBusy,
  onToggleWatchlist,
  alertCondition,
  onAlertConditionChange,
  alertPrice,
  onAlertPriceChange,
  alertFrequency,
  onAlertFrequencyChange,
  alertBusy,
  alertMessage,
  onAlertSubmit,
  metrics,
  marketCap,
  focusPlanToken,
  focusReviewToken = 0,
  highlightOrderId = null,
  onBoundStrategyChange,
  onRequestOrder,
  onCloseOrder,
  railTool = null,
  onCloseRailTool,
  strategyId = null,
  strategyName = null,
  onOpenAi,
  onOpenPlan,
  onOpenSymbolReview,
  newsFeedTab = "news",
  onNewsFeedTabChange,
  news = [],
  press = [],
  comments = [],
  commentText = "",
  onCommentTextChange,
  onPostComment,
  onDeleteComment,
  commentBusy = false,
  canComment = false,
  currentUserId,
  commentsPlaceholder = "",
  commentsPost = "",
  commentsEmpty = "",
  commentsDelete = "",
  tabLoading = false,
  newsReady = false,
  pressReady = false,
  degraded = false,
  degradedLabel = "",
  errorLabel = "",
  loadingLabel = "",
  dragging,
  onResizeStart,
  onResizeKeyNudge,
}: Props) {
  const t = useTranslations("symbol");

  function onResizeKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!onResizeKeyNudge) return;
    // Handle is left of rail: ArrowLeft widens, ArrowRight narrows.
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onResizeKeyNudge(12);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onResizeKeyNudge(-12);
    }
  }

  return (
    <>
      <button
        type="button"
        className="aw-workbench-resizer"
        aria-label={t("resizeRail")}
        data-dragging={dragging ? "true" : undefined}
        onPointerDown={onResizeStart}
        onKeyDown={onResizeKeyDown}
      />

      <aside className="aw-workbench-rail min-h-0 overflow-hidden bg-[var(--aw-canvas)]">
        {railTool ? (
          <SymbolRailToolHost
            tool={railTool}
            onClose={onCloseRailTool ?? onCloseOrder ?? (() => {})}
            symbol={symbol}
            assetType={assetType}
            strategyId={strategyId}
            strategyName={strategyName}
            onOpenAi={onOpenAi}
            onOpenPlan={onOpenPlan}
            onOpenSymbolReview={onOpenSymbolReview}
            newsFeedTab={newsFeedTab}
            onNewsFeedTabChange={onNewsFeedTabChange ?? (() => {})}
            news={news}
            press={press}
            comments={comments}
            commentText={commentText}
            onCommentTextChange={onCommentTextChange ?? (() => {})}
            onPostComment={onPostComment ?? (() => {})}
            onDeleteComment={onDeleteComment ?? (() => {})}
            commentBusy={commentBusy}
            canComment={canComment}
            currentUserId={currentUserId}
            commentsPlaceholder={commentsPlaceholder}
            commentsPost={commentsPost}
            commentsEmpty={commentsEmpty}
            commentsDelete={commentsDelete}
            tabLoading={tabLoading}
            newsReady={newsReady}
            pressReady={pressReady}
            degraded={degraded}
            degradedLabel={degradedLabel}
            errorLabel={errorLabel}
            loadingLabel={loadingLabel}
          />
        ) : (
          <>
            <SymbolRailQuoteIsland
              symbol={symbol}
              assetType={assetType}
              isIndex={isIndex}
              marketCap={marketCap}
              metrics={metrics}
              inWatchlist={inWatchlist}
              watchBusy={watchBusy}
              onToggleWatchlist={onToggleWatchlist}
              alert={{
                condition: alertCondition,
                onConditionChange: onAlertConditionChange,
                price: alertPrice,
                onPriceChange: onAlertPriceChange,
                frequency: alertFrequency,
                onFrequencyChange: onAlertFrequencyChange,
                busy: alertBusy,
                message: alertMessage,
                onSubmit: onAlertSubmit,
              }}
            />
            <SymbolOrderRail
              symbol={symbol}
              assetType={assetType}
              isIndex={isIndex}
              onBoundStrategyChange={onBoundStrategyChange}
              focusPlanToken={focusPlanToken}
              focusReviewToken={focusReviewToken}
              highlightOrderId={highlightOrderId}
              onRequestOrder={onRequestOrder}
              onCloseOrder={onCloseOrder}
            />
          </>
        )}
      </aside>
    </>
  );
}
