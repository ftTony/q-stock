import { cachedFetch } from "@/lib/cache";
import {
  futuRequest,
  isFutuConfigured,
} from "@/lib/market/providers/futu-http";
import type { ShortRow } from "@/lib/market/providers/longbridge-research";
import { normalizeSymbol, toFutuSymbol } from "@/lib/market/symbols";
import { MarketDataError } from "@/lib/market/types";
import type { AssetType } from "@/lib/types";

type FutuShortItem = {
  timestamp?: number;
  timestamp_str?: string;
  close_price?: number;
  daily_trade_avg_ratio?: number;
  /** US */
  short_percent?: number;
  total_shares_short?: number;
  volume?: number;
  /** HK */
  shares_traded?: number;
  short_sell_shares_traded?: number;
  short_sell_turnover?: number;
};

type FutuShortPayload = {
  market?: string;
  items?: FutuShortItem[];
};

/** Map Futu daily-short item → chart ShortRow (rate + close are primary). */
export function mapFutuShortItem(row: FutuShortItem): ShortRow | null {
  const tsRaw = row.timestamp_str?.trim();
  const tsMs = Number(row.timestamp ?? 0);
  const timestamp =
    tsRaw ||
    (tsMs > 0
      ? new Date(tsMs > 1e12 ? tsMs : tsMs * 1000).toISOString().slice(0, 10)
      : "");
  if (!timestamp) return null;

  const close = Number(row.close_price);
  const closeOk = Number.isFinite(close) ? close : null;

  const shortPct = Number(row.short_percent);
  const avgRatio = Number(row.daily_trade_avg_ratio);
  const shortShares = Number(row.short_sell_shares_traded);
  const traded = Number(row.shares_traded);
  let rate: number | null = null;
  if (Number.isFinite(shortPct)) rate = shortPct;
  else if (
    Number.isFinite(shortShares) &&
    Number.isFinite(traded) &&
    traded > 0
  ) {
    rate = (shortShares / traded) * 100;
  } else if (Number.isFinite(avgRatio)) rate = avgRatio;

  const usShares = Number(row.total_shares_short);
  const vol = Number(row.volume);
  const turnover = Number(row.short_sell_turnover);

  return {
    timestamp,
    rate,
    close: closeOk,
    amount: Number.isFinite(usShares)
      ? usShares
      : Number.isFinite(shortShares)
        ? shortShares
        : null,
    totalAmount: Number.isFinite(vol)
      ? vol
      : Number.isFinite(turnover)
        ? turnover
        : Number.isFinite(traded)
          ? traded
          : null,
    balance: null,
  };
}

/**
 * GET /api/v1.0/quote/{symbol}/short/daily-volume — HK/US short history.
 * Maps into the same ShortRow shape as Longbridge shortTrades.
 */
export async function fetchFutuShort(
  symbol: string,
  assetType: AssetType,
  count = 30,
): Promise<ShortRow[]> {
  if (assetType === "crypto" || assetType === "cn") {
    throw new MarketDataError("Futu short is HK/US only", "futu");
  }
  if (!isFutuConfigured()) {
    throw new MarketDataError("Futu credentials not configured", "futu");
  }
  const normalized = normalizeSymbol(symbol, assetType);
  const code = toFutuSymbol(normalized, assetType);
  const n = Math.min(90, Math.max(1, count));
  const key = `futu:short:${code}:${n}`;

  return cachedFetch(key, 600_000, async () => {
    const path = `/api/v1.0/quote/${encodeURIComponent(code)}/short/daily-volume`;
    const { data } = await futuRequest<FutuShortPayload>("GET", path, {
      query: { count: n },
    });
    const items = data?.items ?? [];
    const out = items
      .map(mapFutuShortItem)
      .filter((r): r is ShortRow => r != null);
    if (!out.length) {
      throw new MarketDataError(`No short data for ${code}`, "futu");
    }
    return out;
  });
}
