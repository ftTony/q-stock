/**
 * Futu cloud stock-screen (screener) adapter.
 *
 * Filter keys and factor ids follow Futu `simple_property` / `cumulative_property`
 * definitions. The screener returns codes + factors; a snapshot call fills the
 * OHLC / turnover columns so the UI can show a complete table.
 *
 * @see https://open.futunn.com/zh-cn/api/quote/screening/stock-screen
 */
import { cachedFetch } from "@/lib/cache";
import { isFutuConfigured, futuRequest } from "@/lib/market/providers/futu-http";
import { normalizeSymbol } from "@/lib/market/symbols";
import {
  SCREENER_FACTORS,
  filterScreenerRows,
  sortScreenerRows,
  type ScreenerFactor,
  type ScreenerFilters,
  type ScreenerMarket,
  type ScreenerPage,
  type ScreenerRow,
  type ScreenerSortField,
  type SortDirection,
} from "@/lib/market/screener-model";

type FactorResult = {
  value?: string | number;
  property?: { name?: number | string; days?: number };
  res?: { dval?: number; ival?: string; sval?: string; result_type?: number };
};

type ScreenItem = {
  code?: string;
  name?: string;
  sc_name?: string;
  tc_name?: string;
  results?: Record<string, FactorResult>[];
};

/** Futu financial property ids (term=Q1 / MRQ) used as screener factors. */
const FINANCIAL_FACTORS = [
  4101, 4102, 4103, 4105, 4106, 4107, 4108, 4109, 4110, 4219, 4220, 4801,
] as const;

type SnapshotRow = {
  code?: string;
  name?: string;
  sc_name?: string;
  tc_name?: string;
  last_price?: number | string;
  prev_close_price?: number | string;
  open_price?: number | string;
  high_price?: number | string;
  low_price?: number | string;
  volume?: number | string;
  turnover?: number | string;
  /** Level-1 quote book + valuation / activity ratios. */
  bid_price?: number | string;
  ask_price?: number | string;
  bid_vol?: number | string;
  ask_vol?: number | string;
  bid_ask_ratio?: number | string;
  pe_ratio?: number | string;
  pe_ttm_ratio?: number | string;
  pb_ratio?: number | string;
  turnover_rate?: number | string;
  volume_ratio?: number | string;
  amplitude?: number | string;
  total_market_val?: number | string;
  circular_market_val?: number | string;
  net_asset?: number | string;
  net_profit?: number | string;
  net_asset_per_share?: number | string;
  earning_per_share?: number | string;
  dividend_lfy_ratio?: number | string;
  dividend_ratio_ttm?: number | string;
  close_price_20day?: number | string;
  highest52weeks_price?: number | string;
  update_time?: number | string;
  equity_valid?: boolean;
  suspension?: boolean;
};

const SCREEN_TTL_MS = 60_000;
const MARKET_ID: Record<ScreenerMarket, number> = {
  stock: 2,
  hk: 1,
  cn: 3,
};

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function factor(item: ScreenItem, name: number, days?: number): number | null {
  for (const entry of item.results ?? []) {
    const result =
      entry.simple_property_result ??
      entry.cumulative_property_result ??
      entry.financial_property_result ??
      entry.featured_property_result;
    if (!result) continue;
    if (Number(result.property?.name) !== name) continue;
    if (days != null && result.property?.days != null && result.property.days !== days) {
      continue;
    }
    const raw = num(result.res?.dval) ?? num(result.res?.ival) ?? num(result.value);
    return raw;
  }
  return null;
}

/** Futu factor values carry a multiplier; restore to display units. */
function priceValue(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = Math.abs(raw) > 1_000 ? raw / 1_000 : raw;
  return v > 0 ? v : undefined;
}

/** P/B and volume-ratio factors are scaled by 1e5. */
function ratioValue(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = Math.abs(raw) > 1_000 ? raw / 1e5 : raw;
  return v > 0 ? v : undefined;
}

/** Cumulative factors use 1e3 for ordinary percentages, 1e8 for extremes. */
function percentValue(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = Math.abs(raw) > 1e6 ? raw / 1e8 : raw / 1_000;
  return Number.isFinite(v) && Math.abs(v) <= 1_000 ? v : undefined;
}

/** 2301 is total market value × 1000; expose 亿 (1e8 currency units). */
function marketCapValue(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = raw / 1e11;
  return v > 0 ? v : undefined;
}

/** Financial ratios arrive as int64-scaled percentages (15.652% -> 15652). */
function financialPercent(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = raw / 1e3;
  return Number.isFinite(v) && Math.abs(v) <= 1_000 ? v : undefined;
}

/** Amounts (元) are int64-scaled by 1e3; expose 亿 (1e8 currency units). */
function amountYi(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = raw / 1e11;
  return v > 0 ? v : undefined;
}

/** EPS-like per-share values are int64-scaled by 1e3 (2.85 -> 2850). */
function perShare(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const v = raw / 1e3;
  return Number.isFinite(v) && Math.abs(v) < 1e6 ? v : undefined;
}

/** 委比 is already a percentage in Futu's snapshot. */
function signedValue(raw: number | null): number | undefined {
  return raw != null && Number.isFinite(raw) ? raw : undefined;
}

function signedPercent(raw: number | null): number | undefined {
  const v = signedValue(raw);
  return v != null && Math.abs(v) <= 100 ? v : undefined;
}

function positive(raw: number | null): number | undefined {
  return raw != null && Number.isFinite(raw) && raw > 0 ? raw : undefined;
}

function bidAskRatio(
  bid: number | undefined,
  ask: number | undefined,
): number | undefined {
  if (bid == null || ask == null || bid + ask <= 0) return undefined;
  return ((bid - ask) / (bid + ask)) * 100;
}

function peValue(raw: number | null): number | undefined {
  if (raw == null) return undefined;
  const abs = Math.abs(raw);
  const v = abs > 1_000_000 ? raw / 100_000 : abs > 1_000 ? raw / 1_000 : raw;
  return Number.isFinite(v) && Math.abs(v) < 10_000 ? v : undefined;
}

const RETRIEVE_QUERIES = [
  { simple_property: { name: 2201 } },
  { simple_property: { name: 2217 } },
  { simple_property: { name: 2301 } },
  { simple_property: { name: 2303 } },
  { simple_property: { name: 2304 } },
  { simple_property: { name: 2305 } },
  { cumulative_property: { name: 3102, days: 1 } },
  { cumulative_property: { name: 3103, days: 1 } },
  { cumulative_property: { name: 3102, days: 5 } },
  { cumulative_property: { name: 3102, days: 20 } },
  ...FINANCIAL_FACTORS.map((name) => ({
    financial_property: { name, term: 1 },
  })),
];

type SortProperty = {
  type: "simple" | "financial" | "cumulative";
  name: number;
  days?: number;
  term?: number;
};

/** Futu factor id backing each UI condition, used to order the screened pool. */
const FACTOR_SORT_PROPERTIES: Partial<Record<ScreenerFactor, SortProperty>> = {
  price: { type: "simple", name: 2201 },
  percentChange: { type: "cumulative", name: 3102, days: 1 },
  marketCap: { type: "simple", name: 2301 },
  floatMarketCap: { type: "simple", name: 2301 },
  netProfit: { type: "financial", name: 4101, term: 1 },
  revenue: { type: "financial", name: 4105, term: 1 },
  roe: { type: "financial", name: 4110, term: 1 },
  netProfitMargin: { type: "financial", name: 4107, term: 1 },
  grossMargin: { type: "financial", name: 4108, term: 1 },
  debtRatio: { type: "financial", name: 4109, term: 1 },
  netProfitGrowth: { type: "financial", name: 4102, term: 1 },
  revenueGrowth: { type: "financial", name: 4106, term: 1 },
  change5d: { type: "cumulative", name: 3102, days: 5 },
  change20d: { type: "cumulative", name: 3102, days: 20 },
  dividendYield: { type: "simple", name: 2305 },
  dividendYieldTtm: { type: "financial", name: 4219, term: 1 },
  eps: { type: "financial", name: 4801, term: 1 },
  peTtm: { type: "simple", name: 2303 },
  peStatic: { type: "simple", name: 2303 },
  pb: { type: "simple", name: 2304 },
  volumeRatio: { type: "simple", name: 2217 },
  amplitude: { type: "cumulative", name: 3103, days: 1 },
};

/**
 * Futu cannot run filtered screen queries on this key, so the pool is fetched
 * in batches. Sorting the pool by the active condition's factor puts matching
 * stocks in the first batches; the final ordering is still applied locally.
 */
function buildSort(filters: ScreenerFilters) {
  // Only a "min only" condition benefits from ordering the pool by that
  // factor: descending puts the matching tail first. Bounded / upper ranges
  // are better served by the stable large-cap pool (ASC sorts surface a lot of
  // symbols with no factor data at all).
  for (const field of SCREENER_FACTORS) {
    const range = filters.ranges?.[field];
    const property = FACTOR_SORT_PROPERTIES[field];
    if (!range || range.min == null || range.max != null || !property) continue;
    if (property.type === "financial") {
      return {
        direction: "DESC",
        financial_property: {
          name: property.name,
          ...(property.term ? { term: property.term } : {}),
        },
      };
    }
    if (property.type === "cumulative") {
      return {
        direction: "DESC",
        cumulative_property: { name: property.name, days: property.days },
      };
    }
    return { direction: "DESC", simple_property: { name: property.name } };
  }
  return { direction: "DESC", simple_property: { name: 2301 } };
}

async function fetchSnapshots(
  codes: string[],
  assetType: ScreenerMarket,
): Promise<{ rows: Map<string, SnapshotRow>; rateLimited: boolean }> {
  const bySymbol = new Map<string, SnapshotRow>();
  let rateLimited = false;
  for (let i = 0; i < codes.length; i += 100) {
    const chunk = codes.slice(i, i + 100);
    if (!chunk.length) break;
    try {
      const { data } = await futuRequest<{ snapshot_list?: SnapshotRow[] }>(
        "POST",
        "/api/v1.0/quote/snapshot",
        { body: { code_list: chunk } },
      );
      for (const row of data.snapshot_list ?? []) {
        if (!row.code) continue;
        bySymbol.set(normalizeSymbol(row.code, assetType), row);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Stop widening the pool when the quote API is throttled; hammering it
      // with more batches only prolongs the throttling window.
      if (/rate limit|439|-11\b/i.test(message)) rateLimited = true;
      console.warn("[screener] snapshot chunk failed:", message);
      if (rateLimited) break;
    }
  }
  return { rows: bySymbol, rateLimited };
}

function mapRow(
  item: ScreenItem,
  assetType: ScreenerMarket,
  snapshot: SnapshotRow | undefined,
): ScreenerRow | null {
  if (!item.code) return null;
  const symbol = normalizeSymbol(item.code, assetType);
  if (!symbol) return null;

  const factorPrice = priceValue(factor(item, 2201));
  const snapPrice = num(snapshot?.last_price);
  const price = snapPrice && snapPrice > 0 ? snapPrice : factorPrice;
  if (!(price && price > 0)) return null;

  // Futu sometimes sends 1e-6 as a missing prev_close sentinel. The screen
  // factor (3102, days=1) is authoritative for the daily change in that case.
  const factorChange = percentValue(factor(item, 3102, 1));
  const snapPrev = num(snapshot?.prev_close_price);
  const prevRatio = snapPrev && snapPrev > 0 ? price / snapPrev : 0;
  const snapChange =
    prevRatio >= 0.05 && prevRatio <= 20
      ? ((price - snapPrev!) / snapPrev!) * 100
      : undefined;
  const percentChange = snapChange ?? factorChange ?? 0;
  const derivedPrev =
    percentChange > -99 ? price / (1 + percentChange / 100) : price;
  const previousClose =
    snapChange != null && Math.abs(snapChange - percentChange) < 0.5
      ? snapPrev!
      : derivedPrev;
  const change = price - previousClose;
  const high = num(snapshot?.high_price);
  const low = num(snapshot?.low_price);
  const open = num(snapshot?.open_price);
  const volume = num(snapshot?.volume) ?? undefined;
  const turnover = num(snapshot?.turnover) ?? undefined;
  const snapUpdated = num(snapshot?.update_time);
  const snapshotAmplitude =
    high && low && previousClose > 0
      ? ((high - low) / previousClose) * 100
      : undefined;
  const amplitude =
    signedValue(num(snapshot?.amplitude)) ??
    snapshotAmplitude ??
    percentValue(factor(item, 3103, 1));

  // Snapshot is authoritative for the quote book and valuation ratios; the
  // screen factors stay as fallback when a snapshot chunk is missing.
  const bidPrice = positive(num(snapshot?.bid_price));
  const askPrice = positive(num(snapshot?.ask_price));
  const bidSize = positive(num(snapshot?.bid_vol));
  const askSize = positive(num(snapshot?.ask_vol));
  const bidAsk =
    signedPercent(num(snapshot?.bid_ask_ratio)) ??
    bidAskRatio(bidSize, askSize);
  const snapCap = positive(num(snapshot?.total_market_val));
  const marketCap =
    snapCap != null ? snapCap / 1e8 : marketCapValue(factor(item, 2301));
  const peStatic = signedValue(num(snapshot?.pe_ratio));
  const peTtm =
    signedValue(num(snapshot?.pe_ttm_ratio)) ?? peValue(factor(item, 2303));
  const pb = signedValue(num(snapshot?.pb_ratio)) ?? ratioValue(factor(item, 2304));
  const volumeRatio =
    signedValue(num(snapshot?.volume_ratio)) ?? ratioValue(factor(item, 2217));
  const turnoverRate = signedValue(num(snapshot?.turnover_rate));
  // Fundamental factors (Futu financial_property, term=Q1/MRQ) combined with
  // snapshot valuation fields feed the grouped screener conditions.
  const snapFloatCap = positive(num(snapshot?.circular_market_val));
  const floatMarketCap = snapFloatCap != null ? snapFloatCap / 1e8 : undefined;
  const snapNetAssets = positive(num(snapshot?.net_asset));
  const netAssets = snapNetAssets != null ? snapNetAssets / 1e8 : undefined;
  const snapNetProfit = positive(num(snapshot?.net_profit));
  const netProfit =
    snapNetProfit != null
      ? snapNetProfit / 1e8
      : amountYi(factor(item, 4101));
  const revenue = amountYi(factor(item, 4105));
  const roe = financialPercent(factor(item, 4110));
  const netProfitMargin = financialPercent(factor(item, 4107));
  const grossMargin = financialPercent(factor(item, 4108));
  const debtRatio = financialPercent(factor(item, 4109));
  const netProfitGrowth = financialPercent(factor(item, 4102));
  const revenueGrowth = financialPercent(factor(item, 4106));
  const dividendYield =
    financialPercent(factor(item, 4220)) ??
    signedValue(num(snapshot?.dividend_lfy_ratio));
  const dividendYieldTtm =
    financialPercent(factor(item, 4219)) ??
    signedValue(num(snapshot?.dividend_ratio_ttm));
  const eps =
    perShare(factor(item, 4801)) ?? positive(num(snapshot?.earning_per_share));
  const netAssetPerShare = positive(num(snapshot?.net_asset_per_share));
  const close20 = positive(num(snapshot?.close_price_20day));
  const change20d =
    percentValue(factor(item, 3102, 20)) ??
    (close20 && close20 > 0 ? (price / close20 - 1) * 100 : undefined);
  const high52 = positive(num(snapshot?.highest52weeks_price));
  const position52w =
    high52 && high52 > 0 ? (price / high52) * 100 : undefined;

  const name =
    snapshot?.sc_name ||
    snapshot?.name ||
    snapshot?.tc_name ||
    item.sc_name ||
    item.name ||
    item.tc_name;

  return {
    symbol,
    ...(name ? { name } : {}),
    price,
    change,
    percentChange,
    ...(open && open > 0 ? { open } : {}),
    ...(high && high > 0 ? { high } : {}),
    ...(low && low > 0 ? { low } : {}),
    ...(previousClose > 0 ? { previousClose } : {}),
    ...(volume != null && volume > 0 ? { volume } : {}),
    ...(turnover != null && turnover > 0 ? { turnover } : {}),
    ...(bidPrice != null ? { bidPrice } : {}),
    ...(askPrice != null ? { askPrice } : {}),
    ...(bidSize != null ? { bidSize } : {}),
    ...(askSize != null ? { askSize } : {}),
    ...(bidAsk != null ? { bidAskRatio: bidAsk } : {}),
    ...(amplitude != null && Math.abs(amplitude) <= 1_000
      ? { amplitude }
      : {}),
    ...(turnoverRate != null ? { turnoverRate } : {}),
    ...(volumeRatio != null ? { volumeRatio } : {}),
    ...(marketCap != null ? { marketCap } : {}),
    ...(peStatic != null ? { peStatic } : {}),
    ...(peTtm != null ? { peTtm } : {}),
    ...(pb != null ? { pb } : {}),
    ...(percentValue(factor(item, 3102, 5)) != null
      ? { change5d: percentValue(factor(item, 3102, 5))! }
      : {}),
    ...(floatMarketCap != null ? { floatMarketCap } : {}),
    ...(netAssets != null ? { netAssets } : {}),
    ...(netProfit != null ? { netProfit } : {}),
    ...(revenue != null ? { revenue } : {}),
    ...(roe != null ? { roe } : {}),
    ...(netProfitMargin != null ? { netProfitMargin } : {}),
    ...(grossMargin != null ? { grossMargin } : {}),
    ...(debtRatio != null ? { debtRatio } : {}),
    ...(netProfitGrowth != null ? { netProfitGrowth } : {}),
    ...(revenueGrowth != null ? { revenueGrowth } : {}),
    ...(change20d != null ? { change20d } : {}),
    ...(position52w != null ? { position52w } : {}),
    ...(dividendYield != null ? { dividendYield } : {}),
    ...(dividendYieldTtm != null ? { dividendYieldTtm } : {}),
    ...(eps != null ? { eps } : {}),
    ...(netAssetPerShare != null ? { netAssetPerShare } : {}),
    timestamp: snapUpdated
      ? Math.floor(snapUpdated / 1000)
      : Math.floor(Date.now() / 1000),
  };
}

export function isFutuScreenerConfigured(): boolean {
  return isFutuConfigured();
}

/**
 * Cursor-paged screener page. Futu's filtered stock-screen queries are not
 * available on every key, so the market screen is fetched in batches and the
 * Futu/Longbridge-style factor filters are applied to the mapped rows.
 */
export async function getFutuScreenerPage({
  market,
  nextKey = "",
  pageSize = 25,
  filters,
  sortField,
  sortDirection,
}: {
  market: ScreenerMarket;
  nextKey?: string;
  pageSize?: number;
  filters: ScreenerFilters;
  sortField: ScreenerSortField;
  sortDirection: SortDirection;
}): Promise<ScreenerPage> {
  if (!isFutuConfigured()) throw new Error("Futu not configured");
  const batchSize = 120;
  const key = [
    "futu:screen:v12",
    market,
    nextKey,
    JSON.stringify(filters),
    sortField,
    sortDirection,
  ].join(":");

  return cachedFetch(key, SCREEN_TTL_MS, async () => {
    const body: Record<string, unknown> = {
      screen_queries: [
        {
          simple_field_query: {
            simple_field: 1,
            screen_value_list: [MARKET_ID[market]],
          },
        },
      ],
      retrieve_queries: RETRIEVE_QUERIES,
      limit: batchSize,
      ...(nextKey ? { next_key: nextKey } : {}),
    };
    body.sort = buildSort(filters);

    const seen = new Set<string>();
    const rows: ScreenerRow[] = [];
    let cursor = nextKey;
    let hasMore = false;
    let total = 0;

    // Keep pulling batches until enough rows match the active conditions.
    // Narrow filters (e.g. small cap + high growth) need more of the pool.
    const maxBatches = 6;
    let matched = 0;
    for (let batch = 0; batch < maxBatches; batch++) {
      const response = await futuRequest<{ items?: ScreenItem[] }>(
        "POST",
        "/api/v1.0/quote/stock-screen",
        {
          body: {
            ...body,
            ...(cursor ? { next_key: cursor } : {}),
          },
        },
      );
      const items = response.data.items ?? [];
      const codes = items.map((item) => item.code).filter(Boolean) as string[];
      const { rows: snapshots, rateLimited } = await fetchSnapshots(codes, market);
      for (const item of items) {
        const row = mapRow(
          item,
          market,
          snapshots.get(normalizeSymbol(item.code ?? "", market)),
        );
        if (!row || seen.has(row.symbol)) continue;
        seen.add(row.symbol);
        rows.push(row);
      }
      total = response.total ?? rows.length;
      hasMore = Boolean(response.hasMore && response.nextKey);
      cursor = hasMore ? response.nextKey! : "";
      matched = filterScreenerRows(rows, filters).length;
      if (rateLimited) {
        hasMore = false;
        cursor = "";
      }
      if (!hasMore || matched >= pageSize) break;
    }

    const filtered = sortScreenerRows(
      filterScreenerRows(rows, filters),
      sortField,
      sortDirection,
    );
    return {
      rows: filtered.slice(0, pageSize),
      nextKey: hasMore ? cursor : "",
      hasMore,
      total,
      source: "futu",
    };
  });
}
