export type AssetType = "stock" | "hk" | "crypto" | "cn";

export const ASSET_TYPES = ["stock", "hk", "crypto", "cn"] as const;

/** Chart period. T = session line (1m), 1/5 = minute candles. */
export type CandleResolution = "T" | "1" | "5" | "D" | "W" | "M" | "Q" | "Y";

/**
 * Daily+ candle price adjustment (ex-rights/ex-dividend).
 * - none: raw prices (不复权)
 * - forward: 前复权 — latest price stays real, history rescaled
 * - backward: 后复权 — listing-era price stays real, current price inflated
 */
export type PriceAdjust = "none" | "forward" | "backward";

export const INTRADAY_RESOLUTIONS: CandleResolution[] = ["T", "1", "5"];

export function isIntradayResolution(r: CandleResolution): boolean {
  return r === "T" || r === "1" || r === "5";
}

export interface OhlcvBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** US extended-hours snapshot (pre / post / overnight). */
export type ExtendedSessionQuote = {
  price: number;
  change: number;
  percentChange: number;
  timestamp?: number;
  high?: number;
  low?: number;
  volume?: number;
};

export type QuoteSession =
  | "pre"
  | "regular"
  | "post"
  | "overnight";

export interface Quote {
  symbol: string;
  assetType: AssetType;
  marketStatus?: "open" | "closed" | "halted" | "suspended" | "unknown";
  quoteSource?: "ws" | "rest" | "cache";
  price: number;
  change: number;
  percentChange: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  timestamp: number;
  /** Traded volume (shares / base asset). */
  volume?: number;
  /** Notional turnover (quote currency). */
  turnover?: number;
  /** Best bid / ask (L1). */
  bid?: number;
  ask?: number;
  bidSize?: number;
  askSize?: number;
  /** Snapshot fundamentals (Futu); used by rail stats when Finnhub metrics miss. */
  marketCap?: number;
  peTtm?: number;
  peStatic?: number;
  pb?: number;
  week52High?: number;
  week52Low?: number;
  beta?: number;
  sharesOutstanding?: number;
  /** Session amplitude % when provider supplies it. */
  amplitude?: number;
  /** Display name from provider (often English for US). Prefer nameZh/nameEn by locale. */
  name?: string;
  /** Simplified Chinese display name when provider supplies it (e.g. Longbridge nameCn). */
  nameZh?: string;
  /** English display name when provider supplies it. */
  nameEn?: string;
  /** US pre-market (when broker provides it). */
  preMarket?: ExtendedSessionQuote;
  /** US after-hours. */
  postMarket?: ExtendedSessionQuote;
  /** US overnight session. */
  overnight?: ExtendedSessionQuote;
  /** Latest regular-session quote retained while an extended quote is active. */
  regularSession?: ExtendedSessionQuote;
  /** Which session `price` / change currently reflect. */
  activeSession?: QuoteSession;
}

export interface SearchResult {
  symbol: string;
  displaySymbol: string;
  description: string;
  assetType: AssetType;
  type?: string;
}

/** Popular symbols shown on market home when no search. */
export const POPULAR_STOCKS = [
  "AAPL",
  "MSFT",
  "GOOGL",
  "AMZN",
  "NVDA",
  "META",
  "TSLA",
  "JPM",
] as const;

/** Internal HK codes are zero-padded 5 digits (no .HK suffix). */
export const POPULAR_HK = [
  "00700",
  "09988",
  "03690",
  "01810",
  "00941",
  "01299",
  "02318",
  "00388",
] as const;

export const POPULAR_CRYPTO = [
  "BTC",
  "ETH",
  "SOL",
  "BNB",
  "XRP",
  "ADA",
  "DOGE",
  "AVAX",
  "DOT",
  "LINK",
  "MATIC",
  "UNI",
  "LTC",
  "ATOM",
  "NEAR",
  "APT",
  "ARB",
  "OP",
  "SUI",
  "PEPE",
] as const;

/** A-share thscode (exchange suffix required). */
export const POPULAR_CN = [
  "600519.SH",
  "000001.SZ",
  "000858.SZ",
  "601318.SH",
  "300750.SZ",
  "002594.SZ",
  "601012.SH",
  "000333.SZ",
  "600036.SH",
  "601166.SH",
  "600276.SH",
  "000651.SZ",
  "002415.SZ",
  "300059.SZ",
  "601888.SH",
  "600900.SH",
  "601899.SH",
  "000568.SZ",
  "002475.SZ",
  "603259.SH",
  "688981.SH",
  "300760.SZ",
  "600030.SH",
  "601398.SH",
  "601288.SH",
  "600000.SH",
  "000002.SZ",
  "601127.SH",
  "002714.SZ",
  "600887.SH",
] as const;

export function parseAssetType(
  value: string | null | undefined,
): AssetType {
  if (value === "crypto") return "crypto";
  if (value === "hk") return "hk";
  if (value === "cn") return "cn";
  return "stock";
}

/** US, HK, or CN listed equities (not crypto). */
export function isEquity(assetType: AssetType): boolean {
  return assetType === "stock" || assetType === "hk" || assetType === "cn";
}

/** Finnhub fundamentals / US-centric company endpoints. */
export function isUsEquity(assetType: AssetType): boolean {
  return assetType === "stock";
}

/** Map internal ticker to Finnhub exchange symbol. */
export function toFinnhubSymbol(symbol: string, assetType: AssetType): string {
  const s = symbol.toUpperCase().replace(/^BINANCE:/, "");
  if (assetType === "crypto") {
    if (s.includes(":")) return s;
    const base = s.replace(/USDT$/, "");
    return `BINANCE:${base}USDT`;
  }
  if (assetType === "hk") {
    const code = s
      .replace(/^HK\./, "")
      .replace(/\.HK$/, "")
      .replace(/\D/g, "");
    if (!code) return s;
    return `${code.padStart(5, "0").replace(/^0+(?=\d)/, "") || code}.HK`;
  }
  return s;
}

export function normalizeSymbol(symbol: string, assetType: AssetType): string {
  const s = symbol.toUpperCase().trim();
  if (assetType === "crypto") {
    return s
      .replace(/^BINANCE:/, "")
      .replace(/USDT$/, "")
      .replace(/USD$/, "");
  }
  if (assetType === "hk") {
    const raw = s
      .replace(/^HK\./, "")
      .replace(/\.HK$/, "")
      .replace(/\D/g, "");
    if (!raw) return s;
    return raw.padStart(5, "0");
  }
  if (assetType === "cn") {
    return normalizeCnThscode(s);
  }
  return s.replace(/\.US$/i, "").replace(/^US\./, "");
}

/** Infer SH/SZ/BJ exchange from bare A-share code digits. */
export function inferCnExchange(code: string): "SH" | "SZ" | "BJ" {
  const digits = code.replace(/\D/g, "");
  if (digits.startsWith("6") || digits.startsWith("9")) return "SH";
  if (digits.startsWith("4") || digits.startsWith("8")) return "BJ";
  return "SZ";
}

/** Canonical A-share id: `600519.SH`. */
export function normalizeCnThscode(symbol: string): string {
  let s = symbol.toUpperCase().trim();
  s = s.replace(/^SH\./, "").replace(/^SZ\./, "").replace(/^BJ\./, "");
  const m = s.match(/^(\d{6})\.(SH|SZ|BJ)$/);
  if (m) return `${m[1]}.${m[2]}`;
  const digits = s.replace(/\D/g, "");
  if (digits.length >= 6) {
    const code = digits.slice(-6);
    return `${code}.${inferCnExchange(code)}`;
  }
  if (digits.length > 0) {
    const code = digits.padStart(6, "0");
    return `${code}.${inferCnExchange(code)}`;
  }
  return s;
}
