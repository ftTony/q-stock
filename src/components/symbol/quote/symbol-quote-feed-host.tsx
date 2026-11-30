"use client";

import { useSymbolQuoteFeed } from "@/components/symbol/hooks/use-symbol-quote-feed";
import type { AssetType, Quote } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
  initialQuote?: Quote | null;
};

/**
 * Invisible mount point for the symbol live-quote pipeline.
 * Keeps WS + poll off the workbench shell render path.
 */
export function SymbolQuoteFeedHost({
  symbol,
  assetType,
  initialQuote = null,
}: Props) {
  useSymbolQuoteFeed(symbol, assetType, initialQuote);
  return null;
}
