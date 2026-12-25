/**
 * UI-facing market data shapes formerly exported from Node provider modules.
 * Live data comes from FastAPI; these are type-only contracts for the client.
 */

export type CapitalBucket = { large: number; medium: number; small: number };

export type CapitalSnapshot = {
  timestamp: number;
  inflow: CapitalBucket;
  outflow: CapitalBucket;
  /** Broker id or `cache-stale` for closing snapshot. */
  source?: string;
  /** Unix seconds when the snapshot was written. */
  asOf?: number;
  degraded?: boolean;
};

export type ShortRow = {
  timestamp: string;
  rate: number | null;
  close: number | null;
  totalAmount: number | null;
  amount: number | null;
  balance: number | null;
};

export type OptionRow = {
  symbol: string;
  strike: number;
  last: number;
  prevClose: number;
  chgPct: number | null;
  iv: number | null;
  oi: number;
  volume: number;
  /** Best bid/ask — Futu snapshot; null for Longbridge. */
  bid?: number | null;
  ask?: number | null;
  bidVol?: number | null;
  askVol?: number | null;
  bidAskRatio?: number | null;
  open?: number | null;
  high?: number | null;
  low?: number | null;
};

export type OptionExpiryStat = {
  iv: number | null;
  expectedMove: number | null;
  callVolume: number | null;
  putVolume: number | null;
};

export type OptionChainStats = {
  underlyingIv: number | null;
  underlyingHv: number | null;
  byExpiry: Record<string, OptionExpiryStat>;
};

export type IndustryStock = {
  symbol: string;
  name: string;
  price: number;
  percentChange: number;
  marketCap?: number;
};

export type IndustryHeatCell = {
  id: string;
  name: string;
  /** Daily change in percent (e.g. 2.31 for +2.31%). */
  percentChange: number;
  /** Relative weight for treemap area (market cap). */
  weight: number;
  volume?: number;
  stocks: IndustryStock[];
};

export type SecurityCalcRow = {
  symbol: string;
  localSymbol: string;
  marketCap?: number;
  turnoverRate?: number;
  amplitude?: number;
  volumeRatio?: number;
  changeSpeed?: number;
  change5d?: number;
  change10d?: number;
  change20d?: number;
  change60d?: number;
  change120d?: number;
  change250d?: number;
  changeYtd?: number;
};

export type IndexConstituent = {
  symbol: string;
  name: string;
  price: number;
  percentChange: number;
  volume: number;
  turnover: number;
  change?: number;
  peTtm?: number;
  pb?: number;
  dividendYieldTtm?: number;
  dividendTtm?: number;
  payoutRatio?: number;
  open?: number;
  prevClose?: number;
  high?: number;
  low?: number;
  bid?: number;
  ask?: number;
  bidVol?: number;
  askVol?: number;
  amplitude?: number;
  turnoverRate?: number;
  volumeRatio?: number;
  marketCap?: number;
  circulatingMarketCap?: number;
  changeSpeed?: number;
};

export type IndexConstituentsPage = {
  constituents: IndexConstituent[];
  nextKey: string | null;
  hasMore: boolean;
  total: number;
  source: "futu" | "longbridge";
  degraded?: boolean;
};

/** Matches Longbridge WarrantType. */
export type WarrantKind = "call" | "put" | "bull" | "bear" | "inline";

export type WarrantStatusKind =
  | "unknown"
  | "suspend"
  | "prepareList"
  | "normal";

export type WarrantRow = {
  symbol: string;
  name: string;
  callPrice: number | null;
  toCallPrice: number | null;
  effectiveLeverage: number | null;
  leverageRatio: number | null;
  conversionRatio: number | null;
  balancePoint: number | null;
  status: WarrantStatusKind;
  type: WarrantKind;
  last: number;
  chgPct: number | null;
};
