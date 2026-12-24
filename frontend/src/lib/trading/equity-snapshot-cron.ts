import { prisma } from "@/lib/db";
import {
  prevUtcDay,
  utcDayString,
} from "@/lib/trading/equity-calendar-math";
import { upsertCashSnapshot } from "@/lib/trading/equity-snapshot";

export const EQUITY_SNAPSHOT_BATCH = 50;

/**
 * `lastRunAsOf` = the yesterday `asOfDate` we last successfully wrote for.
 * Run when UTC clock is past 00:05 and we have not yet written yesterday.
 */
export function shouldRunDailyEquityJob(
  now: Date,
  lastRunAsOf: string | null,
): boolean {
  const today = utcDayString(now);
  const yesterday = prevUtcDay(today);
  if (lastRunAsOf === yesterday) return false;
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (mins < 5) return false;
  return true;
}

export async function runYesterdayCashEquitySnapshots(opts?: {
  batchSize?: number;
  now?: Date;
}): Promise<{ users: number; asOfDate: string }> {
  const now = opts?.now ?? new Date();
  const asOfDate = prevUtcDay(utcDayString(now));
  const batchSize = opts?.batchSize ?? EQUITY_SNAPSHOT_BATCH;

  let users = 0;
  let cursor: string | undefined;
  for (;;) {
    const accounts = await prisma.paperAccount.findMany({
      where: { accountType: "cash" },
      select: { userId: true, id: true },
      orderBy: { id: "asc" },
      take: batchSize,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (accounts.length === 0) break;
    for (const a of accounts) {
      try {
        await upsertCashSnapshot(a.userId, asOfDate, "cron");
        users += 1;
      } catch (err) {
        console.error(
          `[equity-snapshot] failed user=${a.userId} asOf=${asOfDate}`,
          err,
        );
      }
    }
    cursor = accounts[accounts.length - 1]!.id;
    if (accounts.length < batchSize) break;
  }
  return { users, asOfDate };
}
