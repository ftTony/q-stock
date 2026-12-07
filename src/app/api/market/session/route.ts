import { NextResponse } from "next/server";
import {
  defaultTradingCalendarWindow,
  ensureTradingCalendarWarm,
  EQUITY_TRADE_MARKETS,
} from "@/lib/market/providers/futu-trading-days";
import { getEquitySession, getVenueSessionStatus } from "@/lib/market/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-side equity session snapshot (Futu trading-days when warmed).
 * Clients should prefer this over in-browser clock-only helpers.
 */
export async function GET() {
  const { fromYmd, toYmd } = defaultTradingCalendarWindow();
  // Soft: don't fail the status payload if Futu is down.
  await ensureTradingCalendarWarm(EQUITY_TRADE_MARKETS, fromYmd, toYmd).catch(
    () => undefined,
  );
  const equity = getEquitySession();
  return NextResponse.json({
    ...equity,
    venues: {
      stock: getVenueSessionStatus("stock"),
      hk: getVenueSessionStatus("hk"),
      cn: getVenueSessionStatus("cn"),
    },
  });
}
