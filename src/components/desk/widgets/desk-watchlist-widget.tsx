"use client";

import { SymbolWatchlistPanel } from "@/components/symbol/watchlist/symbol-watchlist-panel";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
};

/** Watchlist is list-scoped (not one symbol); still highlights active desk symbol if set. */
export function DeskWatchlistWidget({ widget }: Props) {
  const symbol = widget.symbol ?? "AAPL";
  const assetType: AssetType = widget.assetType ?? "stock";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <SymbolWatchlistPanel
        currentSymbol={symbol}
        currentAssetType={assetType}
        quotesEnabled
        embedded
      />
    </div>
  );
}
