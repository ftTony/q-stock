import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { fetchTradeTicks } from "@/lib/market/book";
import {
  isExpectedEmptyBookMessage,
  isUpstreamConnectMessage,
} from "@/lib/market/book-empty";
import {
  ADVANCED_QUOTES_REQUIRED,
  canUseAdvancedQuotes,
} from "@/lib/market/advanced-quotes";
import { MarketDataError } from "@/lib/market/types";
import { withUserMarket } from "@/lib/market/with-user-market";
import { parseAssetType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await auth();
    return await withUserMarket(session?.user?.id, async () => {
      const { searchParams } = new URL(req.url);
      const symbol = searchParams.get("symbol");
      const assetType = parseAssetType(searchParams.get("assetType"));
      if (!symbol) {
        return NextResponse.json({ error: "symbol required" }, { status: 400 });
      }
      if (assetType === "crypto") {
        return NextResponse.json({
          trades: [],
          unavailable: true,
          reason: "empty_book",
        });
      }
      if (!canUseAdvancedQuotes()) {
        return NextResponse.json(
          {
            trades: [],
            unavailable: true,
            code: ADVANCED_QUOTES_REQUIRED,
          },
          { status: 403 },
        );
      }
      try {
        const trades = await fetchTradeTicks(symbol, assetType, 50);
        return NextResponse.json({ trades });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (isExpectedEmptyBookMessage(msg)) {
          return NextResponse.json({
            trades: [],
            unavailable: true,
            reason: "empty_book",
          });
        }
        if (isUpstreamConnectMessage(msg)) {
          console.warn("[trades] upstream connect");
          return NextResponse.json({
            trades: [],
            unavailable: true,
            reason: "upstream",
          });
        }
        console.warn("[trades]", msg);
        return NextResponse.json({
          trades: [],
          unavailable: true,
          reason: "empty_book",
        });
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "trades failed";
    if (err instanceof MarketDataError) {
      return NextResponse.json({ error: msg }, { status: 502 });
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
