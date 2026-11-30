import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { dayPnl } from "@/lib/trading/equity-calendar-math";
import {
  ensureTodayCashSnapshot,
  listCashSnapshots,
} from "@/lib/trading/equity-snapshot";

/** ~3y window for 年视图列表；单用户快照体量很小 */
const MAX_RANGE_DAYS = 1200;

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00.000Z`);
  const b = Date.parse(`${to}T00:00:00.000Z`);
  return Math.round((b - a) / 86_400_000);
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return NextResponse.json({ error: "from/to required YYYY-MM-DD" }, { status: 400 });
  }
  if (from > to || daysBetween(from, to) > MAX_RANGE_DAYS) {
    return NextResponse.json({ error: "Invalid range" }, { status: 400 });
  }

  await ensureTodayCashSnapshot(session.user.id);
  const snapshots = await listCashSnapshots(session.user.id, from, to);
  const pnlMap = dayPnl(snapshots);
  const pnlByDay: Record<string, number | null> = {};
  for (const [k, v] of pnlMap) pnlByDay[k] = v;

  return NextResponse.json({ snapshots, pnlByDay });
}
