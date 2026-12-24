"use client";

import { Suspense } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import { TradePanel } from "@/components/symbol/page/symbol-page-dynamics";
import { PanelSkeleton } from "@/components/ui/panel-skeleton";
import { markPrice } from "@/lib/market/extended-hours";
import { localizedNameFromQuote } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
  strategyId?: string | null;
  strategyName?: string | null;
  onOpenAi?: () => void;
  onOpenPlan?: () => void;
  onOpenSymbolReview?: (orderId?: string | null) => void;
  onClose?: () => void;
};

/** Side-layout order ticket — occupies the full right rail (quote + plan). */
export function SymbolRailTradeTicket({
  symbol,
  assetType,
  strategyId = null,
  strategyName = null,
  onOpenAi,
  onOpenPlan,
  onOpenSymbolReview,
  onClose,
}: Props) {
  const t = useTranslations("trading");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { quote } = useLiveSymbolQuote(symbol, assetType);
  const lastPrice = markPrice(quote);
  const percentChange = quote?.percentChange ?? null;
  const quoteName = localizedNameFromQuote(quote, locale) ?? null;
  const bid = quote?.bid ?? null;
  const ask = quote?.ask ?? null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {onClose ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-1.5">
          <span className="text-[12px] font-medium text-[var(--foreground)]">
            {t("deskOpenTicket")}
          </span>
          <button
            type="button"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none border-0 bg-transparent text-[var(--muted)] shadow-none transition hover:bg-transparent hover:text-[var(--foreground)]"
            aria-label={tCommon("close")}
            title={tCommon("close")}
            onClick={onClose}
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      ) : null}
      <Suspense
        fallback={
          <div className="min-h-0 flex-1 p-4">
            <PanelSkeleton rows={5} label={t("loading")} />
          </div>
        }
      >
        <TradePanel
          symbol={symbol}
          assetType={assetType}
          lastPrice={lastPrice}
          percentChange={percentChange}
          quoteName={quoteName}
          bid={bid}
          ask={ask}
          onOpenAi={onOpenAi}
          onOpenPlan={onOpenPlan}
          onOpenSymbolReview={onOpenSymbolReview}
          strategyId={strategyId ?? ""}
          strategyName={strategyName}
        />
      </Suspense>
    </div>
  );
}
