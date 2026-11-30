import { prisma } from "@/lib/db";
import { accountReportingMetrics } from "@/lib/trading/account";
import {
  prevUtcDay,
  utcDayString,
} from "@/lib/trading/equity-calendar-math";
import { getQuote } from "@/lib/market";
import { positionNotionalReportingUsd } from "@/lib/trading/reporting-equity";

export function needsTodayBackfill(
  existingAsOf: string | null,
  todayUtc: string,
): boolean {
  return existingAsOf !== todayUtc;
}

export async function computeCashBookSnapshot(userId: string): Promise<{
  equity: number;
  cashUsd: number;
  positionsValueUsd: number;
  borrowedUsd: number;
}> {
  const metrics = await accountReportingMetrics(userId, "cash");
  const rates = metrics.rates;
  const positions = await prisma.paperPosition.findMany({
    where: { userId, accountType: "cash" },
  });

  let positionsValueUsd = 0;
  for (const p of positions) {
    const qty = Number(p.qty);
    const cost = Number(p.avgCost);
    let price = cost;
    try {
      const q = await getQuote(p.symbol, p.assetType);
      if (q.price > 0) price = q.price;
    } catch {
      /* avgCost fallback */
    }
    positionsValueUsd += positionNotionalReportingUsd(
      p.assetType,
      qty,
      price,
      rates,
    );
  }

  const cashUsd = metrics.cashUsd;
  const borrowedUsd = Number(metrics.account.borrowedBalance);
  const interest = metrics.interest.interestAccrued;
  const equity = cashUsd + positionsValueUsd - borrowedUsd - interest;
  return { equity, cashUsd, positionsValueUsd, borrowedUsd };
}

export async function upsertCashSnapshot(
  userId: string,
  asOfDate: string,
  source: "cron" | "page_backfill",
): Promise<void> {
  const snap = await computeCashBookSnapshot(userId);
  const asOf = new Date(`${asOfDate}T00:00:00.000Z`);
  await prisma.paperEquitySnapshot.upsert({
    where: {
      userId_accountType_asOfDate: {
        userId,
        accountType: "cash",
        asOfDate: asOf,
      },
    },
    create: {
      userId,
      accountType: "cash",
      asOfDate: asOf,
      equity: snap.equity,
      cashUsd: snap.cashUsd,
      positionsValueUsd: snap.positionsValueUsd,
      borrowedUsd: snap.borrowedUsd,
      source,
    },
    update: {
      equity: snap.equity,
      cashUsd: snap.cashUsd,
      positionsValueUsd: snap.positionsValueUsd,
      borrowedUsd: snap.borrowedUsd,
      source,
    },
  });
}

/** Page path: only fill missing *today* snapshot. */
export async function ensureTodayCashSnapshot(
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  const today = utcDayString(now);
  const existing = await prisma.paperEquitySnapshot.findUnique({
    where: {
      userId_accountType_asOfDate: {
        userId,
        accountType: "cash",
        asOfDate: new Date(`${today}T00:00:00.000Z`),
      },
    },
    select: { asOfDate: true },
  });
  const asOf =
    existing?.asOfDate != null
      ? existing.asOfDate.toISOString().slice(0, 10)
      : null;
  if (!needsTodayBackfill(asOf, today)) return;
  await upsertCashSnapshot(userId, today, "page_backfill");
}

export async function listCashSnapshots(
  userId: string,
  from: string,
  to: string,
) {
  const rows = await prisma.paperEquitySnapshot.findMany({
    where: {
      userId,
      accountType: "cash",
      asOfDate: {
        gte: new Date(`${from}T00:00:00.000Z`),
        lte: new Date(`${to}T00:00:00.000Z`),
      },
    },
    orderBy: { asOfDate: "asc" },
  });
  return rows.map((r) => ({
    asOfDate: r.asOfDate.toISOString().slice(0, 10),
    equity: Number(r.equity),
    cashUsd: Number(r.cashUsd),
    positionsValueUsd: Number(r.positionsValueUsd),
    borrowedUsd: Number(r.borrowedUsd),
    source: r.source,
  }));
}

export { prevUtcDay, utcDayString };
