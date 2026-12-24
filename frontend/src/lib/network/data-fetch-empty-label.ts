import type { DataFetchKind } from "@/lib/network/classify-data-fetch-error";

/** English fallbacks when i18n keys are missing. */
export const DATA_FETCH_EMPTY_EN: Record<
  DataFetchKind,
  { chart: string; quote: string }
> = {
  offline: {
    chart: "Offline — no candle cache for this symbol",
    quote: "Offline — no quote available",
  },
  credentials: {
    chart: "Market credentials missing — cannot load candles",
    quote: "Market credentials missing — cannot load quote",
  },
  timeout: {
    chart: "Request timed out — tap retry",
    quote: "Quote request timed out — tap retry",
  },
  generic: {
    chart: "Could not load candles — tap retry",
    quote: "Could not load quote — tap retry",
  },
};

export function chartEmptyKey(kind: DataFetchKind): string {
  if (kind === "offline") return "chartOfflineEmpty";
  if (kind === "credentials") return "chartCredentialsEmpty";
  if (kind === "timeout") return "chartTimeoutEmpty";
  return "chartFetchEmpty";
}

export function quoteEmptyKey(kind: DataFetchKind): string {
  if (kind === "offline") return "quoteOfflineEmpty";
  if (kind === "credentials") return "quoteCredentialsEmpty";
  if (kind === "timeout") return "quoteTimeoutEmpty";
  return "quoteFetchEmpty";
}
