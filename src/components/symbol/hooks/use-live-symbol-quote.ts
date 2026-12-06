"use client";

import { useMemo } from "react";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";
import {
  classifyDataFetchError,
  type DataFetchKind,
} from "@/lib/network/classify-data-fetch-error";
import type { AssetType, Quote } from "@/lib/types";

function quoteTimestamp(quote: Quote | null | undefined): Date | null {
  if (!quote?.timestamp) return null;
  const ms =
    quote.timestamp > 1e12 ? quote.timestamp : quote.timestamp * 1000;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Subscribe to the live quote cache without owning WS/poll.
 * Use under quote islands (bar, rail header, open dock) so ticks do not
 * re-render the workbench shell.
 */
export function useLiveSymbolQuote(symbol: string, assetType: AssetType) {
  const query = useSymbolQuote(symbol, assetType, {
    // Feed host owns refetchInterval; this observer only tracks cache.
    refetchInterval: false,
  });
  const quote = query.data?.quote ?? null;
  const hasPrice = Boolean(quote && quote.price > 0);
  const isError = query.isError && !hasPrice;
  const online =
    typeof navigator === "undefined" ? true : navigator.onLine !== false;
  const errorKind: DataFetchKind | null = isError
    ? classifyDataFetchError(query.error, online)
    : null;
  const updatedAt = useMemo(
    () =>
      quoteTimestamp(quote) ??
      (query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- raw timestamp
    [quote?.timestamp, query.dataUpdatedAt],
  );
  return {
    quote,
    updatedAt,
    isFetching: query.isFetching,
    isError,
    errorKind,
    refetchQuote: query.refetch,
  };
}
