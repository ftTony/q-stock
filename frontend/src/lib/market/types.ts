import type { Quote } from "@/lib/types";

/** Broker / venue ids used in settings UI and quote `source` fields. */
export type MarketProviderId =
  | "longbridge"
  | "futu"
  | "finnhub"
  | "binance"
  | "okx"
  | "fuyao";

export type EquityVendorId = "longbridge" | "futu";
export type CryptoVendorId = "binance" | "okx";

export type QuoteWithSource = Quote & { source?: MarketProviderId };
