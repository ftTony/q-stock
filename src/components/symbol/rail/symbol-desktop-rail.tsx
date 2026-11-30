"use client";

import { useEffect, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import { SymbolOrderRail } from "@/components/symbol/rail/symbol-order-rail";
import { SymbolRailQuoteHeader } from "@/components/symbol/rail/symbol-rail-quote-header";
import { SymbolRailStats } from "@/components/symbol/rail/symbol-rail-stats";
import type { EarningsMetric } from "@/components/market/earnings-panel";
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
  alertFrequency: "once" | "daily" | "always";
  onAlertFrequencyChange: (v: "once" | "daily" | "always") => void;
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
  dragging,
  onResizeStart,
  onResizeKeyNudge,
}: Props) {
  const t = useTranslations("symbol");
  const { quote, updatedAt } = useLiveSymbolQuote(symbol, assetType);

  // Fill empty alert price once a live tick arrives (SSR may have had none).
  useEffect(() => {
    if (alertPrice || !quote?.price || !(quote.price > 0)) return;
    onAlertPriceChange(String(Number(quote.price.toFixed(4))));
  }, [alertPrice, quote?.price, onAlertPriceChange]);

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
        <div className="shrink-0">
          <SymbolRailQuoteHeader
            symbol={symbol}
            assetType={assetType}
            quote={quote}
            updatedAt={updatedAt}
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
          <SymbolRailStats
            quote={quote}
            metrics={metrics}
            assetType={assetType}
            marketCap={marketCap}
            isIndex={isIndex}
          />
        </div>
        <SymbolOrderRail
          symbol={symbol}
          assetType={assetType}
          isIndex={isIndex}
          onBoundStrategyChange={onBoundStrategyChange}
          focusPlanToken={focusPlanToken}
          focusReviewToken={focusReviewToken}
          highlightOrderId={highlightOrderId}
          onRequestOrder={onRequestOrder}
        />
      </aside>
    </>
  );
}
