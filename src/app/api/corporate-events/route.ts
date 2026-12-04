import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getCorporateEvents } from "@/lib/market/corporate-events";
import { withUserMarket } from "@/lib/market/with-user-market";
import { parseAssetType } from "@/lib/types";

/** Corporate actions (splits / reverse splits / ex-dividend) for chart markers. */
export async function GET(req: Request) {
  try {
    const session = await auth();
    return await withUserMarket(session?.user?.id, async () => {
      const { searchParams } = new URL(req.url);
      const symbol = searchParams.get("symbol");
      const assetType = parseAssetType(searchParams.get("assetType"));
      const locale = searchParams.get("locale") || "en";
      if (!symbol) {
        return NextResponse.json({ error: "symbol required" }, { status: 400 });
      }
      const now = Math.floor(Date.now() / 1000);
      // Full history so long-held equities (e.g. NVDA's 2000+ splits and
      // decades of dividends) annotate correctly; markers are capped in UI.
      const from = now - 40 * 365 * 24 * 3600;
      const events = await getCorporateEvents(
        symbol,
        assetType,
        from,
        now,
        locale,
      );
      return NextResponse.json({ events });
    });
  } catch (err) {
    console.error("corporate-events", err);
    // Events are decorative — never fail the chart over them.
    return NextResponse.json({ events: [] });
  }
}
