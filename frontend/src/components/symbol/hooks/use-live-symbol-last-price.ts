"use client";

import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";
import { markPrice } from "@/lib/market/extended-hours";
import type { AssetType } from "@/lib/types";

/**
 * Price-only quote observer — re-renders only when mark price changes,
 * not on every quote object identity / bid-ask tick noise.
 */
export function useLiveSymbolLastPrice(symbol: string, assetType: AssetType) {
  const query = useSymbolQuote(symbol, assetType, {
    refetchInterval: false,
  });
  return markPrice(query.data?.quote ?? null);
}
