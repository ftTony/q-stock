import { fetchServerRankBoards } from "@/lib/api/market-server";
import type { AssetType } from "@/lib/types";
import { isSitemapTicker } from "@/lib/seo/sitemap-locales";
import {
  normalizeSitemapSymbol,
  seedSymbolsForMarket,
  type SitemapMarket,
} from "@/lib/seo/sitemap-seed-symbols";

export type { SitemapMarket };
export { seedSymbolsForMarket };

/** How many symbols to pull per equity market (seed + optional FastAPI ranks). */
function rankLimit(): number {
  const n = Number(process.env.SITEMAP_RANK_LIMIT || 120);
  if (!Number.isFinite(n)) return 120;
  return Math.min(400, Math.max(30, Math.floor(n)));
}

function normalizeSymbol(assetType: AssetType, symbol: string): string {
  return normalizeSitemapSymbol(assetType, symbol);
}

/** Optional FastAPI ranks — soft-fail to seeds. DB merge is Python worker. */
async function symbolsFromFastApiRanks(
  market: SitemapMarket,
): Promise<string[]> {
  if (market === "crypto") return [];
  const limit = rankLimit();
  try {
    const data = await fetchServerRankBoards(market, limit, limit);
    const out = new Set<string>();
    const boards = data.boards ?? { hot: [], gainers: [], losers: [] };
    for (const board of [boards.hot, boards.gainers, boards.losers]) {
      for (const q of board) {
        const n = normalizeSymbol(market, q.symbol);
        if (n) out.add(n);
      }
    }
    return [...out];
  } catch (err) {
    console.warn(
      `[seo] fastapi ranks failed (${market}):`,
      err instanceof Error ? err.message : err,
    );
    return [];
  }
}

/**
 * Resolve sitemap tickers for Next scripts: FastAPI ranks → popular seed.
 * Full DB merge runs in Python worker (`tick_seo_sitemap`).
 */
export async function resolveSymbolsForMarket(
  market: SitemapMarket,
): Promise<string[]> {
  const set = new Set<string>();
  let apiCount = 0;

  try {
    const fromApi = await symbolsFromFastApiRanks(market);
    apiCount = fromApi.length;
    for (const s of fromApi) {
      if (isSitemapTicker(market, s)) set.add(s);
    }
  } catch (err) {
    console.warn(
      `[seo] market API symbols failed (${market}):`,
      err instanceof Error ? err.message : err,
    );
  }

  for (const s of seedSymbolsForMarket(market)) {
    if (isSitemapTicker(market, s)) set.add(s);
  }

  const limit = rankLimit();
  const list = [...set].sort().slice(0, limit);
  console.info(
    `[seo] symbols ${market}=${list.length}/${set.size} (api=${apiCount} +seed cap=${limit})`,
  );
  return list;
}

/** @deprecated Prefer resolveSymbolsForMarket. */
export async function fetchSymbolsFromMarketApi(
  market: SitemapMarket,
): Promise<string[]> {
  return symbolsFromFastApiRanks(market);
}
