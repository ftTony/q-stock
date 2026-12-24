import { cachedFetch } from "@/lib/cache";
import {
  futuRequest,
  isFutuConfigured,
} from "@/lib/market/providers/futu-http";
import {
  injectTradingCalendarWindow,
  isTradingCalendarCovered,
  type FutuTradeMarket,
  type TradeDateType,
  type TradeDayInfo,
} from "@/lib/market/trading-calendar-store";

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const TRADE_TYPES = new Set<TradeDateType>([
  "WHOLE",
  "MORNING",
  "AFTERNOON",
]);

/** Calendar rarely changes — long TTL; warm path still expands coverage. */
const TRADING_DAYS_TTL_MS = 6 * 60 * 60 * 1000;

type FutuTradingDaysRow = {
  time?: string;
  trade_date_type?: string;
  trade_second?: number;
};

type FutuTradingDaysData = {
  trading_days?: FutuTradingDaysRow[];
};

export function parseFutuTradingDaysPayload(
  data: FutuTradingDaysData | null | undefined,
): TradeDayInfo[] {
  const rows = data?.trading_days ?? [];
  const out: TradeDayInfo[] = [];
  for (const row of rows) {
    const time = (row.time || "").trim();
    if (!YMD_RE.test(time)) continue;
    const rawType = (row.trade_date_type || "").toUpperCase();
    if (!TRADE_TYPES.has(rawType as TradeDateType)) continue;
    const tradeSecond = Number(row.trade_second);
    if (!Number.isFinite(tradeSecond) || tradeSecond <= 0) continue;
    out.push({
      time,
      tradeDateType: rawType as TradeDateType,
      tradeSecond: Math.floor(tradeSecond),
    });
  }
  return out;
}

async function fetchTradingDays(
  market: FutuTradeMarket,
  start: string,
  end: string,
): Promise<TradeDayInfo[]> {
  const key = `futu:trading-days:v1:${market}:${start}:${end}`;
  return cachedFetch(key, TRADING_DAYS_TTL_MS, async () => {
    const { data } = await futuRequest<FutuTradingDaysData>(
      "GET",
      "/api/v1.0/quote/trading-days",
      { query: { market, start, end } },
    );
    return parseFutuTradingDaysPayload(data);
  });
}

/**
 * Ensure [fromYmd, toYmd] is covered in the in-memory calendar for each market.
 * No-ops without Futu creds; skips markets already covered.
 */
export async function ensureTradingCalendarWarm(
  markets: readonly FutuTradeMarket[],
  fromYmd: string,
  toYmd: string,
): Promise<void> {
  if (!YMD_RE.test(fromYmd) || !YMD_RE.test(toYmd) || fromYmd > toYmd) return;
  if (!isFutuConfigured()) return;

  for (const market of markets) {
    if (isTradingCalendarCovered(market, fromYmd, toYmd)) continue;
    try {
      const days = await fetchTradingDays(market, fromYmd, toYmd);
      // Empty payload must not mark the whole window as holidays.
      if (days.length === 0) {
        console.warn(
          `[trading-calendar] warm ${market} ${fromYmd}..${toYmd} empty; skip cover`,
        );
        continue;
      }
      injectTradingCalendarWindow(market, fromYmd, toYmd, days);
    } catch (err) {
      console.warn(
        `[trading-calendar] warm ${market} ${fromYmd}..${toYmd} failed`,
        err,
      );
    }
  }
}

/** Default rolling window: past week through ~4 months / year-end buffer. */
export function defaultTradingCalendarWindow(now = new Date()): {
  fromYmd: string;
  toYmd: string;
} {
  const from = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  const to = new Date(now.getTime() + 120 * 24 * 3600 * 1000);
  return { fromYmd: toUtcYmd(from), toYmd: toUtcYmd(to) };
}

function toUtcYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const EQUITY_TRADE_MARKETS: readonly FutuTradeMarket[] = [
  "US",
  "HK",
  "SH",
];
