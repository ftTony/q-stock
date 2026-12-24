import type { AssetType } from "@/lib/types";

export type ScreenerMarket = Exclude<AssetType, "crypto">;

/**
 * Factor keys used by the screener conditions. They mirror the factor groups
 * exposed by Futu `stock-screen` (simple / cumulative / financial property)
 * and Longbridge's screener filters. `ScreenerRow` carries the same keys so a
 * condition can always be evaluated against a fetched row.
 */
export const SCREENER_FACTORS = [
  "price",
  "percentChange",
  "marketCap",
  "floatMarketCap",
  "netProfit",
  "netAssets",
  "revenue",
  "roe",
  "netProfitMargin",
  "grossMargin",
  "debtRatio",
  "netProfitGrowth",
  "revenueGrowth",
  "change5d",
  "change20d",
  "position52w",
  "dividendYield",
  "dividendYieldTtm",
  "eps",
  "netAssetPerShare",
  "peTtm",
  "peStatic",
  "pb",
  "turnover",
  "volume",
  "turnoverRate",
  "volumeRatio",
  "bidAskRatio",
  "amplitude",
] as const;

export type ScreenerFactor = (typeof SCREENER_FACTORS)[number];

/** A condition is an inclusive numeric range; unset bounds are ignored. */
export type ScreenerRange = { min?: number | null; max?: number | null };

export type ScreenerFilters = {
  preset?: "all" | "up" | "down" | "up3" | "down3";
  ranges?: Partial<Record<ScreenerFactor, ScreenerRange>>;
};

export type ScreenerSortField =
  | "symbol"
  | "name"
  | ScreenerFactor
  | "change"
  | "open"
  | "high"
  | "low"
  | "previousClose"
  | "bidPrice"
  | "askPrice"
  | "bidSize"
  | "askSize";

export type SortDirection = "asc" | "desc";

export type ScreenerRow = {
  symbol: string;
  name?: string;
  nameZh?: string;
  price: number;
  change: number;
  percentChange: number;
  open?: number;
  high?: number;
  low?: number;
  previousClose?: number;
  volume?: number;
  turnover?: number;
  /** Level-1 quote book (Futu snapshot / Longbridge quote). */
  bidPrice?: number;
  askPrice?: number;
  bidSize?: number;
  askSize?: number;
  /** 委比: (buy vol - sell vol) / (buy vol + sell vol) * 100. */
  bidAskRatio?: number;
  amplitude?: number;
  turnoverRate?: number;
  volumeRatio?: number;
  /** 亿 (1e8 currency units). */
  marketCap?: number;
  floatMarketCap?: number;
  netProfit?: number;
  netAssets?: number;
  revenue?: number;
  /** Percentages unless noted. */
  roe?: number;
  netProfitMargin?: number;
  grossMargin?: number;
  debtRatio?: number;
  netProfitGrowth?: number;
  revenueGrowth?: number;
  change5d?: number;
  change20d?: number;
  /** 最新价 / 52 周最高价 × 100. */
  position52w?: number;
  dividendYield?: number;
  dividendYieldTtm?: number;
  /** 每股收益 / 每股净资产, in currency units. */
  eps?: number;
  netAssetPerShare?: number;
  /** 市盈率(静), as opposed to peTtm. */
  peStatic?: number;
  peTtm?: number;
  pb?: number;
  industry?: string;
  timestamp?: number;
};

export type ScreenerPage = {
  rows: ScreenerRow[];
  nextKey: string;
  hasMore: boolean;
  total: number;
  source: "futu" | "longbridge" | "popular";
};

export const SCREENER_SORT_FIELDS: ScreenerSortField[] = [
  "symbol",
  "name",
  ...SCREENER_FACTORS,
  "change",
  "open",
  "high",
  "low",
  "previousClose",
  "bidPrice",
  "askPrice",
  "bidSize",
  "askSize",
];

export function parseScreenerMarket(raw: string | null): ScreenerMarket {
  if (raw === "hk" || raw === "cn") return raw;
  return "stock";
}

export function parseSortField(raw: string | null): ScreenerSortField {
  return SCREENER_SORT_FIELDS.includes(raw as ScreenerSortField)
    ? (raw as ScreenerSortField)
    : "percentChange";
}

/** Numeric query params: empty / NaN become null so "unset" survives JSON. */
export function parseNumber(value: string | null): number | null {
  if (value == null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const LEGACY_RANGES: [string, ScreenerFactor, "min" | "max"][] = [
  ["minPrice", "price", "min"],
  ["maxPrice", "price", "max"],
  ["minChange", "percentChange", "min"],
  ["maxChange", "percentChange", "max"],
  ["minTurnover", "turnover", "min"],
  ["minTurnoverRate", "turnoverRate", "min"],
  ["minVolumeRatio", "volumeRatio", "min"],
  ["minMarketCap", "marketCap", "min"],
  ["minPe", "peTtm", "min"],
  ["maxPe", "peTtm", "max"],
  ["minAmplitude", "amplitude", "min"],
  ["minChange5d", "change5d", "min"],
];

function cleanRange(raw: unknown): ScreenerRange | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const min = typeof source.min === "number" && Number.isFinite(source.min) ? source.min : null;
  const max = typeof source.max === "number" && Number.isFinite(source.max) ? source.max : null;
  if (min == null && max == null) return null;
  return { ...(min != null ? { min } : {}), ...(max != null ? { max } : {}) };
}

export function parseFilters(params: URLSearchParams): ScreenerFilters {
  const preset = (["all", "up", "down", "up3", "down3"].includes(
    params.get("preset") ?? "",
  )
    ? params.get("preset")
    : "all") as ScreenerFilters["preset"];

  const ranges: Partial<Record<ScreenerFactor, ScreenerRange>> = {};
  const encoded = params.get("ranges");
  if (encoded) {
    try {
      const parsed = JSON.parse(encoded) as Record<string, unknown>;
      for (const field of SCREENER_FACTORS) {
        const range = cleanRange(parsed[field]);
        if (range) ranges[field] = range;
      }
    } catch {
      // Malformed ranges simply behave like "no filters".
    }
  }
  // Keep old flat query params working for saved links / direct API calls.
  for (const [param, field, side] of LEGACY_RANGES) {
    const value = parseNumber(params.get(param));
    if (value == null) continue;
    ranges[field] = { ...ranges[field], [side]: value };
  }

  return { preset, ...(Object.keys(ranges).length ? { ranges } : {}) };
}

/** Value of a factor on a row, including the few derived ones. */
export function factorValue(row: ScreenerRow, field: ScreenerFactor): number | undefined {
  return row[field];
}

function minOk(value: number | null | undefined, bound: number | null | undefined) {
  return bound == null || (value != null && Number.isFinite(value) && value >= bound);
}

function maxOk(value: number | null | undefined, bound: number | null | undefined) {
  return bound == null || (value != null && Number.isFinite(value) && value <= bound);
}

export function rangeMatches(
  row: ScreenerRow,
  field: ScreenerFactor,
  range: ScreenerRange | undefined,
): boolean {
  if (!range) return true;
  return (
    minOk(factorValue(row, field), range.min) &&
    maxOk(factorValue(row, field), range.max)
  );
}

export function filterScreenerRows(
  rows: ScreenerRow[],
  filters: ScreenerFilters,
): ScreenerRow[] {
  return rows.filter((row) => {
    const pct = row.percentChange ?? 0;
    if (filters.preset === "up" && pct <= 0) return false;
    if (filters.preset === "down" && pct >= 0) return false;
    if (filters.preset === "up3" && pct < 3) return false;
    if (filters.preset === "down3" && pct > -3) return false;
    for (const field of SCREENER_FACTORS) {
      if (!rangeMatches(row, field, filters.ranges?.[field])) return false;
    }
    return true;
  });
}

/** Count active range conditions, ignoring empty ranges. */
export function countScreenerRanges(filters: ScreenerFilters): number {
  return SCREENER_FACTORS.filter((field) => {
    const range = filters.ranges?.[field];
    return range != null && (range.min != null || range.max != null);
  }).length;
}

export function sortScreenerRows(
  rows: ScreenerRow[],
  field: ScreenerSortField,
  direction: SortDirection,
): ScreenerRow[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (field === "symbol" || field === "name") {
      const text = (row: ScreenerRow) =>
        field === "symbol"
          ? row.symbol
          : (row.nameZh ?? row.name ?? row.symbol);
      return sign * text(a).localeCompare(text(b));
    }
    const av = a[field] ?? -Infinity;
    const bv = b[field] ?? -Infinity;
    return sign * (av - bv);
  });
}
