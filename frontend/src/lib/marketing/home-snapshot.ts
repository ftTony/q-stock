import { unstable_cache } from "next/cache";
import { fetchServerQuotes } from "@/lib/api/market-server";
import { normalizeSymbol, type AssetType, type Quote } from "@/lib/types";

/**
 * 首页行情快照 — FastAPI `/api/v1/quotes`（短超时在 serverApiFetchJson）。
 * 失败软降级，不拖首屏。盯盘仍去 /markets。
 */

export type HomeSnapshotRow = {
  id: string;
  /** 个股页路由用：/symbol/{assetType}/{symbol} */
  symbol: string;
  assetType: AssetType;
  market: string;
  nameKey: string | null;
  label: string | null;
  price: number | null;
  percentChange: number | null;
};

export type HomeSnapshot = {
  asOf: string | null;
  rows: HomeSnapshotRow[];
};

const ITEMS: {
  id: string;
  symbol: string;
  assetType: AssetType;
  market: string;
  nameKey: string | null;
  label: string | null;
}[] = [
  {
    id: "IXIC",
    symbol: "IXIC",
    assetType: "stock",
    market: "US",
    nameKey: "indexIxic",
    label: null,
  },
  {
    id: "HSI",
    symbol: "HSI",
    assetType: "hk",
    market: "HK",
    nameKey: "indexHsi",
    label: null,
  },
  {
    id: "SSEC",
    symbol: "000001.SH",
    assetType: "cn",
    market: "CN",
    nameKey: "indexSsec",
    label: null,
  },
  {
    id: "BTC",
    symbol: "BTC",
    assetType: "crypto",
    market: "CRYPTO",
    nameKey: null,
    label: "BTC / USDT",
  },
];

function matchKey(symbol: string, assetType: AssetType): string {
  try {
    return normalizeSymbol(symbol, assetType).toUpperCase();
  } catch {
    return symbol.toUpperCase();
  }
}

async function fetchSnapshot(): Promise<HomeSnapshot> {
  let quotes: Quote[] = [];
  try {
    quotes = await fetchServerQuotes(
      ITEMS.map((i) => ({ symbol: i.symbol, assetType: i.assetType })),
    );
  } catch (err) {
    console.warn(
      "[home-snapshot] FastAPI quotes failed:",
      err instanceof Error ? err.message : err,
    );
  }

  if (!quotes.length) return { asOf: null, rows: [] };

  const byKey = new Map<string, Quote>();
  for (const q of quotes) {
    if (!(Number.isFinite(q.price) && q.price > 0)) continue;
    byKey.set(q.symbol.toUpperCase(), q);
    byKey.set(matchKey(q.symbol, q.assetType), q);
  }

  const rows = ITEMS.map<HomeSnapshotRow>((item) => {
    const q =
      byKey.get(item.symbol.toUpperCase()) ??
      byKey.get(matchKey(item.symbol, item.assetType));
    const ok = q != null && Number.isFinite(q.price) && q.price > 0;
    return {
      id: item.id,
      symbol: item.symbol,
      assetType: item.assetType,
      market: item.market,
      nameKey: item.nameKey,
      label: item.label,
      price: ok ? q!.price : null,
      percentChange:
        ok && Number.isFinite(q!.percentChange) ? q!.percentChange : null,
    };
  });

  const hasAny = rows.some((r) => r.price != null);
  return hasAny
    ? { asOf: new Date().toISOString(), rows }
    : { asOf: null, rows: [] };
}

/** v5：FastAPI quotes，行内带 symbol/assetType。 */
export const getHomeSnapshot = unstable_cache(
  fetchSnapshot,
  ["marketing-home-snapshot-v5"],
  { revalidate: 60 },
);
