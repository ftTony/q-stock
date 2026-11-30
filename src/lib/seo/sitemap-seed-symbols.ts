import { indicesForMarket } from "@/lib/market/indices";
import {
  POPULAR_CN,
  POPULAR_CRYPTO,
  POPULAR_HK,
  POPULAR_STOCKS,
  type AssetType,
} from "@/lib/types";

export type SitemapMarket = "stock" | "hk" | "cn" | "crypto";

export const SITEMAP_POPULAR: Record<SitemapMarket, readonly string[]> = {
  stock: POPULAR_STOCKS,
  hk: POPULAR_HK,
  cn: POPULAR_CN,
  crypto: POPULAR_CRYPTO,
};

function normalizeSymbol(assetType: AssetType, symbol: string): string {
  const s = symbol.trim().toUpperCase();
  if (!s) return "";
  if (assetType === "hk") return s.replace(/\.HK$/i, "").padStart(5, "0");
  return s;
}

/**
 * Offline seed list for SEO peers / sitemap fallback.
 * Kept free of Prisma / market providers so symbol SSR stays lean.
 */
export function seedSymbolsForMarket(market: SitemapMarket): string[] {
  const set = new Set<string>();
  for (const s of SITEMAP_POPULAR[market]) {
    const n = normalizeSymbol(market, s);
    if (n) set.add(n);
  }
  for (const idx of indicesForMarket(market)) {
    const n = normalizeSymbol(market, idx.symbol);
    if (n) set.add(n);
  }
  return [...set].sort();
}

export { normalizeSymbol as normalizeSitemapSymbol };
