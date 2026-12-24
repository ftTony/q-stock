"use client";

import { useLiveSymbolLastPrice } from "@/components/symbol/hooks/use-live-symbol-last-price";
import { SymbolDerivativesPanel } from "@/components/symbol/page/symbol-page-dynamics";
import type { AssetType } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
};

/** Derivatives stack pane — owns lastPrice so the stack shell does not tick. */
export function SymbolStackDerivativesPane({ symbol, assetType }: Props) {
  const lastPrice = useLiveSymbolLastPrice(symbol, assetType);
  return (
    <div className="min-h-0 flex-1 overflow-hidden">
      <SymbolDerivativesPanel
        symbol={symbol}
        assetType={assetType}
        lastPrice={lastPrice}
      />
    </div>
  );
}
