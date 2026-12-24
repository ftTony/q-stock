"use client";

import { Suspense, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { SymbolDockCommentsPanel } from "@/components/symbol/dock/symbol-dock-comments-panel";
import {
  SymbolDockNewsPanel,
  type NewsFeedTab,
} from "@/components/symbol/dock/symbol-dock-news-panel";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import { TradePanel } from "@/components/symbol/page/symbol-page-dynamics";
import { SymbolStackAiPane } from "@/components/symbol/page/symbol-stack-ai-pane";
import { SymbolRailCloseButton } from "@/components/symbol/rail/symbol-rail-close-button";
import { PanelSkeleton } from "@/components/ui/panel-skeleton";
import { markPrice } from "@/lib/market/extended-hours";
import { localizedNameFromQuote } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";
import type {
  CommentRow,
  NewsRow,
  PressRow,
} from "@/components/symbol/tabs/symbol-tabs-panel";

export type RailToolId = "trade" | "news" | "comments" | "ai";

type Props = {
  tool: RailToolId;
  onClose: () => void;
  symbol: string;
  assetType: AssetType;
  strategyId?: string | null;
  strategyName?: string | null;
  onOpenAi?: () => void;
  onOpenPlan?: () => void;
  onOpenSymbolReview?: (orderId?: string | null) => void;
  newsFeedTab: NewsFeedTab;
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
  commentsPlaceholder: string;
  commentsPost: string;
  commentsEmpty: string;
  commentsDelete: string;
  tabLoading: boolean;
  newsReady?: boolean;
  pressReady?: boolean;
  degraded: boolean;
  degradedLabel: string;
  errorLabel: string;
  loadingLabel: string;
};

function RailToolChrome({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const tCommon = useTranslations("common");
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3">
        <span className="text-[12px] font-medium text-[var(--foreground)]">
          {title}
        </span>
        <SymbolRailCloseButton label={tCommon("close")} onClose={onClose} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/** Side layout: tool panels replace the whole right rail (no overlay drawer). */
export function SymbolRailToolHost(p: Props) {
  const tSymbol = useTranslations("symbol");
  const tTrading = useTranslations("trading");
  const locale = useLocale();
  const { quote } = useLiveSymbolQuote(p.symbol, p.assetType);
  const lastPrice = markPrice(quote);
  const percentChange = quote?.percentChange ?? null;
  const quoteName = localizedNameFromQuote(quote, locale) ?? null;
  const bid = quote?.bid ?? null;
  const ask = quote?.ask ?? null;

  // AI owns a single toolbar (title + actions + ✕) — avoid double chrome.
  if (p.tool === "ai") {
    return (
      <SymbolStackAiPane
        symbol={p.symbol}
        assetType={p.assetType}
        onClose={p.onClose}
      />
    );
  }

  const title =
    p.tool === "trade"
      ? tTrading("deskOpenTicket")
      : p.tool === "news"
        ? tSymbol("newsPress")
        : tSymbol("comments");

  return (
    <RailToolChrome title={title} onClose={p.onClose}>
      {p.tool === "trade" ? (
        <Suspense
          fallback={
            <div className="min-h-0 flex-1 p-4">
              <PanelSkeleton rows={5} label={p.loadingLabel} />
            </div>
          }
        >
          <TradePanel
            symbol={p.symbol}
            assetType={p.assetType}
            lastPrice={lastPrice}
            percentChange={percentChange}
            quoteName={quoteName}
            bid={bid}
            ask={ask}
            onOpenAi={p.onOpenAi}
            onOpenPlan={p.onOpenPlan}
            onOpenSymbolReview={p.onOpenSymbolReview}
            strategyId={p.strategyId ?? ""}
            strategyName={p.strategyName}
          />
        </Suspense>
      ) : null}

      {p.tool === "news" ? (
        <SymbolDockNewsPanel
          feedTab={p.newsFeedTab}
          onFeedTabChange={p.onNewsFeedTabChange}
          assetType={p.assetType}
          news={p.news}
          press={p.press}
          tabLoading={p.tabLoading}
          newsReady={p.newsReady}
          pressReady={p.pressReady}
          degraded={p.degraded}
          degradedLabel={p.degradedLabel}
          errorLabel={p.errorLabel}
          loadingLabel={p.loadingLabel}
        />
      ) : null}

      {p.tool === "comments" ? (
        <SymbolDockCommentsPanel
          comments={p.comments}
          commentText={p.commentText}
          onCommentTextChange={p.onCommentTextChange}
          onPostComment={p.onPostComment}
          onDeleteComment={p.onDeleteComment}
          commentBusy={p.commentBusy}
          canComment={p.canComment}
          currentUserId={p.currentUserId}
          commentsPlaceholder={p.commentsPlaceholder}
          commentsPost={p.commentsPost}
          commentsEmpty={p.commentsEmpty}
          commentsDelete={p.commentsDelete}
          tabLoading={p.tabLoading}
          loadingLabel={p.loadingLabel}
        />
      ) : null}
    </RailToolChrome>
  );
}
