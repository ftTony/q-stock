"use client";

import { useEffect, type FormEvent } from "react";
import type { AlertFrequency } from "@/components/alerts/alert-frequency-seg";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import { SymbolRailQuoteHeader } from "@/components/symbol/rail/symbol-rail-quote-header";
import { SymbolRailStats } from "@/components/symbol/rail/symbol-rail-stats";
import type { EarningsMetric } from "@/components/market/earnings-panel";
import type { AssetType } from "@/lib/types";

type AlertProps = {
  condition: "gte" | "lte";
  onConditionChange: (v: "gte" | "lte") => void;
  price: string;
  onPriceChange: (v: string) => void;
  frequency: AlertFrequency;
  onFrequencyChange: (v: AlertFrequency) => void;
  busy: boolean;
  message: string | null;
  onSubmit: (e: FormEvent) => void;
};

type Props = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  marketCap: number | null;
  metrics: EarningsMetric[];
  inWatchlist: boolean;
  watchBusy: boolean;
  onToggleWatchlist: () => void;
  alert: AlertProps;
};

/**
 * Quote + stats island for the desktop rail — ticks stay here so
 * {@link SymbolOrderRail} does not re-render on every price update.
 */
export function SymbolRailQuoteIsland({
  symbol,
  assetType,
  isIndex,
  marketCap,
  metrics,
  inWatchlist,
  watchBusy,
  onToggleWatchlist,
  alert,
}: Props) {
  const { quote, updatedAt } = useLiveSymbolQuote(symbol, assetType);
  const alertPrice = alert.price;
  const onAlertPriceChange = alert.onPriceChange;

  useEffect(() => {
    if (alertPrice || !quote?.price || !(quote.price > 0)) return;
    onAlertPriceChange(String(Number(quote.price.toFixed(4))));
  }, [alertPrice, onAlertPriceChange, quote?.price]);

  return (
    <div className="shrink-0">
      <SymbolRailQuoteHeader
        symbol={symbol}
        assetType={assetType}
        quote={quote}
        updatedAt={updatedAt}
        inWatchlist={inWatchlist}
        watchBusy={watchBusy}
        onToggleWatchlist={onToggleWatchlist}
        alert={alert}
      />
      <SymbolRailStats
        quote={quote}
        metrics={metrics}
        assetType={assetType}
        marketCap={marketCap}
        isIndex={isIndex}
      />
    </div>
  );
}
