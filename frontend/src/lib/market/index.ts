/**
 * Market data barrel — live quotes/candles via FastAPI (`API_INTERNAL_URL`).
 * Node broker providers are retired; do not reintroduce `@/lib/market/providers`.
 */
export {
  fetchServerDailyCandles as getDailyCandles,
  fetchServerQuote as getQuote,
  fetchServerQuotes as getQuotes,
} from "@/lib/api/market-server";
export type { MarketProviderId, QuoteWithSource } from "@/lib/market/types";
