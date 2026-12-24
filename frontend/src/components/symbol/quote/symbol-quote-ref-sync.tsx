"use client";

import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";
import type { AssetType, Quote } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
  quoteRef: { current: Quote | null | undefined };
};

/**
 * Keeps chart screenshot quoteRef fresh without putting the chart (or page
 * shell) on the live-quote subscriber list.
 */
export function SymbolQuoteRefSync({ symbol, assetType, quoteRef }: Props) {
  const { quote } = useLiveSymbolQuote(symbol, assetType);
  quoteRef.current = quote;
  return null;
}
