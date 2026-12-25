/**
 * Server-side market reads via FastAPI (no Node broker providers).
 */
import { serverApiFetchJson } from "@/lib/api/server-fetch";
import type { AssetType, OhlcvBar, Quote } from "@/lib/types";

export async function fetchServerQuote(
  symbol: string,
  assetType: AssetType,
): Promise<Quote> {
  const q = new URLSearchParams({
    symbol,
    assetType,
  });
  const data = await serverApiFetchJson<{ quote: Quote }>(
    `/api/v1/quotes?${q}`,
  );
  return data.quote;
}

export async function fetchServerQuotes(
  items: { symbol: string; assetType: AssetType }[],
): Promise<Quote[]> {
  if (!items.length) return [];

  // Group by assetType — FastAPI batch is single-assetType.
  const byType = new Map<AssetType, string[]>();
  for (const item of items) {
    const list = byType.get(item.assetType) ?? [];
    list.push(item.symbol);
    byType.set(item.assetType, list);
  }

  const out: Quote[] = [];
  await Promise.all(
    [...byType.entries()].map(async ([assetType, symbols]) => {
      const q = new URLSearchParams({
        assetType,
        symbols: symbols.slice(0, 48).join(","),
      });
      const data = await serverApiFetchJson<{ quotes: Quote[] }>(
        `/api/v1/quotes?${q}`,
      );
      out.push(...(data.quotes ?? []));
    }),
  );
  return out;
}

export async function fetchServerDailyCandles(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
): Promise<OhlcvBar[]> {
  const q = new URLSearchParams({
    symbol,
    assetType,
    resolution: "D",
    from: String(from),
    to: String(to),
  });
  const data = await serverApiFetchJson<{ bars?: OhlcvBar[] }>(
    `/api/v1/candles?${q}`,
  );
  return data.bars ?? [];
}

export type RankBoardsPayload = {
  boards: {
    hot: Quote[];
    gainers: Quote[];
    losers: Quote[];
  };
  source?: string;
  degraded?: boolean;
};

export async function fetchServerRankBoards(
  assetType: AssetType,
  limit = 7,
  hotLimit = limit,
): Promise<RankBoardsPayload> {
  const q = new URLSearchParams({
    assetType,
    board: "all",
    limit: String(limit),
    hotLimit: String(hotLimit),
  });
  return serverApiFetchJson<RankBoardsPayload>(`/api/v1/ranks?${q}`);
}
