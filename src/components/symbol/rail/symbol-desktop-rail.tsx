"use client";

import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslations } from "next-intl";
import type { AlertFrequency } from "@/components/alerts/alert-frequency-seg";
import { SymbolOrderRail } from "@/components/symbol/rail/symbol-order-rail";
import { SymbolRailQuoteIsland } from "@/components/symbol/rail/symbol-rail-quote-island";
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
      </aside>
    </>
  );
}
