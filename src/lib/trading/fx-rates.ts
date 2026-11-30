import { prisma } from "@/lib/db";
import {
  isUsdHubPair,
  type PaperCurrency,
} from "@/lib/trading/currencies";
import { TradingError } from "@/lib/trading/errors";
import { TEACHING_FX_SEED } from "@/lib/trading/fx-rate-seed";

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

export function utcDayString(onDay: Date = new Date()): string {
  return onDay.toISOString().slice(0, 10);
}

/** Pure resolver used by tests and by DB-backed resolveTeachingRate. */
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

export async function resolveTeachingRate(
  from: PaperCurrency,
  to: PaperCurrency,
  onDay: Date = new Date(),
): Promise<FxQuote> {
  const day = utcDayString(onDay);
  const dbRows = await prisma.paperFxRate.findMany({
    where: {
      OR: [
        { base: from, quote: to },
        { base: to, quote: from },
      ],
      asOfDate: { lte: new Date(`${day}T00:00:00.000Z`) },
    },
    orderBy: { asOfDate: "desc" },
    take: 20,
  });

  const mapped: FxRateRow[] = [
    ...dbRows.map((r) => ({
      base: r.base,
      quote: r.quote,
      rate: Number(r.rate),
      asOfDate: r.asOfDate.toISOString().slice(0, 10),
      source: r.source,
    })),
    ...TEACHING_FX_SEED,
  ];

  return resolveTeachingRateFromRows(from, to, mapped, onDay);
}
