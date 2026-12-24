"use client";

import { Suspense, useCallback } from "react";
import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import { TradePanel } from "@/components/symbol/page/symbol-page-dynamics";
import { PanelSkeleton } from "@/components/ui/panel-skeleton";
import { markPrice } from "@/lib/market/extended-hours";
import { localizedNameFromQuote } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";

const SymbolTradeDesk = dynamic(
  () =>
    import("@/components/symbol/trade-desk/symbol-trade-desk").then((m) => ({
      default: m.SymbolTradeDesk,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-0 flex-1 p-4">
        <PanelSkeleton rows={4} />
      </div>
    ),
  },
);

type TradeDockView = "desk" | "ticket";

type Props = {
  view: TradeDockView;
  onViewChange: (v: TradeDockView) => void;
  /** Stack layout: desk lives in bottom strip — dock is ticket-only. */
  ticketOnly?: boolean;
  symbol: string;
  assetType: AssetType;
  strategyId: string | null;
  strategyName: string | null;
  onOpenAi: () => void;
  onOpenPlan: () => void;
  onOpenSymbolReview?: (orderId?: string | null) => void;
  loadingLabel: string;
};

/** Trade dock body: side may show desk; ticket is the primary order surface. */
export function SymbolDockTradeBody({
  view,
  onViewChange,
  ticketOnly = false,
  symbol,
  assetType,
  strategyId,
  strategyName,
  onOpenAi,
  onOpenPlan,
  onOpenSymbolReview,
  loadingLabel,
}: Props) {
  const locale = useLocale();
  const { quote } = useLiveSymbolQuote(symbol, assetType);
  const lastPrice = markPrice(quote);
  const percentChange = quote?.percentChange ?? null;
  const quoteName = localizedNameFromQuote(quote, locale) ?? null;
  const bid = quote?.bid ?? null;
  const ask = quote?.ask ?? null;
  const showDesk = !ticketOnly && view === "desk";
  const openTicket = useCallback(() => {
    onViewChange("ticket");
  }, [onViewChange]);

  if (showDesk) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <SymbolTradeDesk
          symbol={symbol}
          assetType={assetType}
          lastPrice={lastPrice}
          onOpenOrder={openTicket}
          layout="column"
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Suspense
        fallback={
          <div className="min-h-0 flex-1 p-4">
            <PanelSkeleton rows={5} label={loadingLabel} />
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
