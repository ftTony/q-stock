/**
 * Futu official rank boards (not full-market screen + local sort).
 * @see https://open.futunn.com/zh-cn/api/quote/rank/rank-top-movers
 * @see https://open.futunn.com/zh-cn/api/quote/rank/rank-hot-list
 */
import { cachedFetch } from "@/lib/cache";
import { isFutuConfigured, futuRequest } from "@/lib/market/providers/futu-http";
import { normalizeSymbol } from "@/lib/market/symbols";
import type { QuoteWithSource } from "@/lib/market/types";
import type { AssetType } from "@/lib/types";

export type FutuRankBoard = "hot" | "gainers" | "losers";

const RANK_CACHE_TTL_MS = 60_000;
const SCREEN_PAGE_SIZE = 300;
const MAX_SCREEN_PAGES = 100;

type TopMoverItem = {
  code?: string;
  name?: string;
  cur_price?: string | number;
  change_ratio?: string | number;
  change_amount?: string | number;
  turnover?: string | number;
  volume?: string | number;
};

type HotListItem = {
  code?: string;
  name?: string;
};

type SnapshotRow = {
  code?: string;
  name?: string;
  sc_name?: string;
  tc_name?: string;
  last_price?: number;
  prev_close_price?: number;
  open_price?: number;
  high_price?: number;
  low_price?: number;
  update_time?: number;
  volume?: number;
  turnover?: number;
  equity_valid?: boolean;
  suspension?: boolean;
};

function asNum(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Map assetType → Futu rank `market` query values (one or more). */
export function futuRankMarkets(assetType: AssetType): string[] {
  if (assetType === "stock") return ["US"];
  if (assetType === "hk") return ["HK"];
  if (assetType === "cn") return ["SH", "SZ"];
  throw new Error("Futu ranks support US / HK / CN equities only");
}

/** Hot-list uses merged CN; movers use SH/SZ. */
export function futuHotListMarket(assetType: AssetType): string {
  if (assetType === "stock") return "US";
  if (assetType === "hk") return "HK";
  if (assetType === "cn") return "CN";
  throw new Error("Futu hot list supports US / HK / CN equities only");
}

export function mapFutuTopMover(
  row: TopMoverItem,
  assetType: AssetType,
): QuoteWithSource | null {
  if (!row.code) return null;
  const price = asNum(row.cur_price);
  if (!(price > 0)) return null;
  const percentChange = asNum(row.change_ratio);
  const change = asNum(row.change_amount);
  return {
    symbol: normalizeSymbol(row.code, assetType),
    assetType,
    price,
    change,
    percentChange,
    high: price,
    low: price,
    open: price,
    previousClose: percentChange !== 0 ? price / (1 + percentChange / 100) : price,
    timestamp: Math.floor(Date.now() / 1000),
    ...(asNum(row.volume) > 0 ? { volume: asNum(row.volume) } : {}),
    ...(asNum(row.turnover) > 0 ? { turnover: asNum(row.turnover) } : {}),
    ...(row.name ? { name: row.name } : {}),
    source: "futu",
  };
}

function mapSnapshot(row: SnapshotRow, assetType: AssetType): QuoteWithSource | null {
  const price = Number(row.last_price ?? 0);
  const previousClose = Number(row.prev_close_price ?? 0);
  if (!row.code || !row.equity_valid || row.suspension || !(price > 0)) {
    return null;
  }
  const change = price - previousClose;
  return {
    symbol: normalizeSymbol(row.code, assetType),
    assetType,
    price,
    change,
    percentChange: previousClose > 0 ? (change / previousClose) * 100 : 0,
    high: Number(row.high_price ?? 0),
    low: Number(row.low_price ?? 0),
    open: Number(row.open_price ?? 0),
    previousClose,
    timestamp: row.update_time
      ? Math.floor(row.update_time / 1000)
      : Math.floor(Date.now() / 1000),
    ...(Number(row.volume) > 0 ? { volume: Number(row.volume) } : {}),
    ...(Number(row.turnover) > 0 ? { turnover: Number(row.turnover) } : {}),
    ...(row.sc_name || row.name || row.tc_name
      ? { name: row.sc_name || row.name || row.tc_name }
      : {}),
    source: "futu",
  };
}

async function fetchTopMovers(
  assetType: AssetType,
  sortDir: "DESCENDING" | "ASCENDING",
  limit: number,
): Promise<QuoteWithSource[]> {
  const pageSize = Math.min(200, Math.max(1, limit));
  const out: QuoteWithSource[] = [];
  const seen = new Set<string>();

  for (const market of futuRankMarkets(assetType)) {
    const { data } = await futuRequest<{ items?: TopMoverItem[] }>(
      "GET",
      "/api/v1.0/quote/rank/top-movers",
      {
        query: {
          market,
          sort_dir: sortDir,
          page_size: pageSize,
        },
      },
    );
    for (const row of data.items ?? []) {
      const q = mapFutuTopMover(row, assetType);
      if (!q || seen.has(q.symbol)) continue;
      seen.add(q.symbol);
      out.push(q);
    }
  }

  const sorted = [...out].sort((a, b) =>
    sortDir === "DESCENDING"
      ? b.percentChange - a.percentChange
      : a.percentChange - b.percentChange,
  );
  return sorted.slice(0, limit);
}

async function fetchHotBoard(
  assetType: AssetType,
  limit: number,
): Promise<QuoteWithSource[]> {
  const n = Math.min(50, Math.max(1, Math.floor(limit)));
  // Snapshot drops suspended / invalid rows — over-fetch so we still fill `n`.
  const pageSize = Math.min(200, Math.max(n * 3, n + 12));
  const market = futuHotListMarket(assetType);
  const { data } = await futuRequest<{ items?: HotListItem[] }>(
    "GET",
    "/api/v1.0/quote/rank/hot-list",
    {
      query: {
        market,
        sort_field: "TRADE_HEAT",
        sort_dir: "DESCENDING",
        page_size: pageSize,
      },
    },
  );

  const codes: string[] = [];
  const names = new Map<string, string>();
  for (const row of data.items ?? []) {
    if (!row.code) continue;
    codes.push(row.code);
    if (row.name) names.set(normalizeSymbol(row.code, assetType), row.name);
  }
  if (!codes.length) {
    throw new Error(`Futu hot-list empty for ${market}`);
  }

  const { data: snap } = await futuRequest<{ snapshot_list?: SnapshotRow[] }>(
    "POST",
    "/api/v1.0/quote/snapshot",
    { body: { code_list: codes.slice(0, pageSize) } },
  );

  const bySym = new Map<string, QuoteWithSource>();
  for (const row of snap.snapshot_list ?? []) {
    const q = mapSnapshot(row, assetType);
    if (!q) continue;
    const nm = names.get(q.symbol);
    if (nm && !q.name) q.name = nm;
    bySym.set(q.symbol, q);
  }

  // Keep hot-list order.
  const ordered: QuoteWithSource[] = [];
  for (const code of codes) {
    const sym = normalizeSymbol(code, assetType);
    const q = bySym.get(sym);
    if (q) ordered.push(q);
    if (ordered.length >= n) break;
  }
  if (!ordered.length) {
    throw new Error(`Futu hot-list snapshot empty for ${market}`);
  }
  return ordered;
}

function screenMarket(assetType: AssetType): number {
  if (assetType === "hk") return 1;
  if (assetType === "stock") return 2;
  throw new Error("Futu screen symbols support US and HK equities only");
}

/**
 * Lightweight symbol list for SEO sitemaps: stock-screen codes only.
 */
export async function getFutuScreenSymbols(
  assetType: AssetType,
  limit: number,
): Promise<string[]> {
  if (!isFutuConfigured()) throw new Error("Futu not configured");
  if (assetType !== "stock" && assetType !== "hk") {
    throw new Error("Futu screen symbols support US and HK equities only");
  }

  const max = Math.min(2000, Math.max(30, Math.floor(limit)));
  const out: string[] = [];
  const seen = new Set<string>();
  let nextKey: string | undefined;
  const maxPages = Math.min(
    MAX_SCREEN_PAGES,
    Math.ceil(max / SCREEN_PAGE_SIZE) + 1,
  );

  for (let page = 0; page < maxPages && out.length < max; page++) {
    const { data, hasMore, nextKey: responseNextKey } = await futuRequest<{
      items?: { code?: string }[];
    }>("POST", "/api/v1.0/quote/stock-screen", {
      body: {
        screen_queries: [
          {
            simple_field_query: {
              simple_field: 1,
              screen_value_list: [screenMarket(assetType)],
            },
          },
        ],
        limit: SCREEN_PAGE_SIZE,
        ...(nextKey ? { next_key: nextKey } : {}),
      },
    });

    for (const item of data.items ?? []) {
      if (!item.code) continue;
      const bare = normalizeSymbol(item.code, assetType);
      if (!bare || seen.has(bare)) continue;
      seen.add(bare);
      out.push(bare);
      if (out.length >= max) break;
    }

    if (!hasMore || out.length >= max) break;
    if (!responseNextKey || responseNextKey === "-1") break;
    nextKey = responseNextKey;
  }

  if (!out.length) {
    throw new Error(`Futu stock screen returned no symbols for ${assetType}`);
  }
  return out;
}

export async function getFutuRankList(
  assetType: AssetType,
  board: FutuRankBoard,
  limit: number,
): Promise<QuoteWithSource[]> {
  if (!isFutuConfigured()) throw new Error("Futu not configured");
  if (assetType !== "stock" && assetType !== "hk" && assetType !== "cn") {
    throw new Error("Futu ranks support US / HK / CN equities only");
  }
  const n = Math.min(50, Math.max(1, Math.floor(limit)));
  // v3: hot-list over-fetch so snapshot drops still fill `n`.
  const key = `futu:rank:api:v3:${assetType}:${board}:${n}`;
  return cachedFetch(key, RANK_CACHE_TTL_MS, async () => {
    if (board === "hot") return fetchHotBoard(assetType, n);
    return fetchTopMovers(
      assetType,
      board === "gainers" ? "DESCENDING" : "ASCENDING",
      n,
    );
  });
}

export async function getFutuRankBoards(
  assetType: AssetType,
  limit: number,
  hotLimit = limit,
): Promise<Record<FutuRankBoard, QuoteWithSource[]>> {
  if (!isFutuConfigured()) throw new Error("Futu not configured");
  const movers = Math.min(50, Math.max(1, Math.floor(limit)));
  const hotN = Math.min(50, Math.max(1, Math.floor(hotLimit)));
  const [hot, gainers, losers] = await Promise.all([
    getFutuRankList(assetType, "hot", hotN),
    getFutuRankList(assetType, "gainers", movers),
    getFutuRankList(assetType, "losers", movers),
  ]);
  return { hot, gainers, losers };
}
