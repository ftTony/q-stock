/** In-memory Futu trading-day tables — sync reads for session helpers. */

export type FutuTradeMarket = "US" | "HK" | "SH";

export type TradeDateType = "WHOLE" | "MORNING" | "AFTERNOON";

export type TradeDayInfo = {
  time: string;
  tradeDateType: TradeDateType;
  tradeSecond: number;
};

export type TradeDayLookup =
  | { status: "unknown" }
  | { status: "holiday" }
  | { status: "trading"; info: TradeDayInfo };

type MarketCalendar = {
  days: Map<string, TradeDayInfo>;
  coveredFrom: string;
  coveredTo: string;
};

const store = new Map<FutuTradeMarket, MarketCalendar>();

export function clearTradingCalendarStore(): void {
  store.clear();
}

/** Test / warm path: merge days and expand the covered [from, to] window. */
export function injectTradingCalendarWindow(
  market: FutuTradeMarket,
  fromYmd: string,
  toYmd: string,
  days: readonly TradeDayInfo[],
): void {
  const existing = store.get(market);
  const nextDays = new Map(existing?.days);
  for (const d of days) {
    nextDays.set(d.time, d);
  }
  const coveredFrom = existing
    ? existing.coveredFrom < fromYmd
      ? existing.coveredFrom
      : fromYmd
    : fromYmd;
  const coveredTo = existing
    ? existing.coveredTo > toYmd
      ? existing.coveredTo
      : toYmd
    : toYmd;
  store.set(market, { days: nextDays, coveredFrom, coveredTo });
}

export function lookupTradeDay(
  market: FutuTradeMarket,
  ymd: string,
): TradeDayLookup {
  const cal = store.get(market);
  if (!cal || ymd < cal.coveredFrom || ymd > cal.coveredTo) {
    return { status: "unknown" };
  }
  const info = cal.days.get(ymd);
  if (!info) return { status: "holiday" };
  return { status: "trading", info };
}

export function isTradingCalendarCovered(
  market: FutuTradeMarket,
  fromYmd: string,
  toYmd: string,
): boolean {
  const cal = store.get(market);
  if (!cal) return false;
  return cal.coveredFrom <= fromYmd && cal.coveredTo >= toYmd;
}
