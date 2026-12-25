import {
  isUsdHubPair,
  type PaperCurrency,
} from "@/lib/trading/currencies";
import { utcDayString } from "@/lib/trading/equity-calendar-math";
import { TradingError } from "@/lib/trading/errors";

export type FxQuote = {
  base: PaperCurrency;
  quote: PaperCurrency;
  rate: number;
  asOfDate: string;
  source: string;
};

export type FxRateRow = {
  base: string;
  quote: string;
  rate: number;
  asOfDate: string;
  source: string;
};

export function invertRate(rate: number): number {
  if (!(rate > 0)) {
    throw new TradingError("Invalid FX rate", "NO_FX_RATE");
  }
  return 1 / rate;
}

/** Pure resolver over teaching / seed FX rows (USD hub). */
export function resolveTeachingRateFromRows(
  from: PaperCurrency,
  to: PaperCurrency,
  rows: FxRateRow[],
  onDay: Date = new Date(),
): FxQuote {
  if (!isUsdHubPair(from, to)) {
    throw new TradingError("FX pair must cross USD", "INVALID_FX_PAIR");
  }
  const day = utcDayString(onDay);
  const eligible = rows
    .filter((r) => r.asOfDate <= day)
    .sort((a, b) => (a.asOfDate < b.asOfDate ? 1 : a.asOfDate > b.asOfDate ? -1 : 0));

  const direct = eligible.find((r) => r.base === from && r.quote === to);
  if (direct) {
    return {
      base: from,
      quote: to,
      rate: direct.rate,
      asOfDate: direct.asOfDate,
      source: direct.source,
    };
  }

  const inverse = eligible.find((r) => r.base === to && r.quote === from);
  if (inverse) {
    return {
      base: from,
      quote: to,
      rate: invertRate(inverse.rate),
      asOfDate: inverse.asOfDate,
      source: inverse.source,
    };
  }

  throw new TradingError("No teaching FX rate", "NO_FX_RATE");
}
