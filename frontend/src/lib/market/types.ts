import type {
  AssetType,
  OhlcvBar,
  PriceAdjust,
  Quote,
  SearchResult,
} from "@/lib/types";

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

export interface MarketDataProvider {
  readonly id: MarketProviderId;
  isConfigured(): boolean;
  /** Return false to skip this provider for the given asset (e.g. crypto on brokers). */
  supports?(assetType: AssetType): boolean;
  getQuote(symbol: string, assetType: AssetType): Promise<QuoteWithSource>;
  getQuotes(
    items: { symbol: string; assetType: AssetType }[],
  ): Promise<QuoteWithSource[]>;
  getDailyCandles(
    symbol: string,
    assetType: AssetType,
    from: number,
    to: number,
    opts?: { adjust?: PriceAdjust },
  ): Promise<OhlcvBar[]>;
  getMonthlyCandles(
    symbol: string,
    assetType: AssetType,
    from: number,
    to: number,
    opts?: { adjust?: PriceAdjust },
  ): Promise<OhlcvBar[]>;
  /** 1m / 5m bars. Optional — providers without minute history omit this. */
  getIntradayCandles?(
    symbol: string,
    assetType: AssetType,
    from: number,
    to: number,
    interval: "1" | "5",
    opts?: { extendedHours?: boolean },
  ): Promise<OhlcvBar[]>;
  searchSymbols(q: string, assetType: AssetType): Promise<SearchResult[]>;
}

export class MarketDataError extends Error {
  constructor(
    message: string,
    public provider?: MarketProviderId,
  ) {
    super(message);
    this.name = "MarketDataError";
  }
}
