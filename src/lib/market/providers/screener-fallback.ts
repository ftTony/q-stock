/** Local screener fallback built from the broader rank boards. */
import { resolveRankBoards } from "@/lib/market/rank-boards";
import {
  filterScreenerRows,
  sortScreenerRows,
  type ScreenerFilters,
  type ScreenerMarket,
  type ScreenerPage,
  type ScreenerRow,
  type ScreenerSortField,
  type SortDirection,
} from "@/lib/market/screener-model";

const BOARD_LIMIT = 50;

function numericPage(nextKey: string): number {
  const n = Number(nextKey);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export async function getFallbackScreenerPage({
  market,
  nextKey = "0",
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
  const { boards, source } = await resolveRankBoards(
    market,
    BOARD_LIMIT,
    BOARD_LIMIT,
  );
  const seen = new Set<string>();
  const rows: ScreenerRow[] = [];
  for (const quote of [...boards.hot, ...boards.gainers, ...boards.losers]) {
    if (!quote?.symbol || seen.has(quote.symbol)) continue;
    seen.add(quote.symbol);
    const amplitude =
      quote.high > 0 && quote.low >= 0 && quote.previousClose > 0
        ? ((quote.high - quote.low) / quote.previousClose) * 100
        : undefined;
    const bidSize = quote.bidSize != null && quote.bidSize > 0 ? quote.bidSize : undefined;
    const askSize = quote.askSize != null && quote.askSize > 0 ? quote.askSize : undefined;
    const bidAskRatio =
      bidSize != null && askSize != null && bidSize + askSize > 0
        ? ((bidSize - askSize) / (bidSize + askSize)) * 100
        : undefined;
    rows.push({
      symbol: quote.symbol,
      ...(quote.name || quote.nameZh
        ? { name: quote.nameZh || quote.name }
        : {}),
      price: quote.price,
      change: quote.change,
      percentChange: quote.percentChange,
      ...(quote.open ? { open: quote.open } : {}),
      ...(quote.high ? { high: quote.high } : {}),
      ...(quote.low ? { low: quote.low } : {}),
      ...(quote.previousClose ? { previousClose: quote.previousClose } : {}),
      ...(quote.volume ? { volume: quote.volume } : {}),
      ...(quote.turnover ? { turnover: quote.turnover } : {}),
      ...(quote.bid ? { bidPrice: quote.bid } : {}),
      ...(quote.ask ? { askPrice: quote.ask } : {}),
      ...(bidSize != null ? { bidSize } : {}),
      ...(askSize != null ? { askSize } : {}),
      ...(bidAskRatio != null ? { bidAskRatio } : {}),
      ...(Number.isFinite(amplitude) ? { amplitude } : {}),
      timestamp: quote.timestamp,
    });
  }

  let filtered = filterScreenerRows(rows, filters);
  // Text sort is stable across pages; numeric sort uses the same comparator
  // as the Futu path so switching providers does not change column semantics.
  filtered = sortScreenerRows(filtered, sortField, sortDirection);
  const page = numericPage(nextKey);
  const slice = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const next = (page + 1) * pageSize;
  return {
    rows: slice,
    nextKey: next < filtered.length ? String(page + 1) : "",
    hasMore: next < filtered.length,
    total: filtered.length,
    source:
      source === "popular-fallback"
        ? "popular"
        : source === "futu"
          ? "futu"
          : "longbridge",
  };
}
