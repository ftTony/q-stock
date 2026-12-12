import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getFutuScreenerPage,
  isFutuScreenerConfigured,
} from "@/lib/market/providers/futu-screener";
import { getFallbackScreenerPage } from "@/lib/market/providers/screener-fallback";
import {
  parseFilters,
  parseScreenerMarket,
  parseSortField,
  type ScreenerPage,
} from "@/lib/market/screener-model";
import { withUserMarket } from "@/lib/market/with-user-market";

/** Paginated screener used by the symbol side drawer. */
export async function GET(req: Request) {
  try {
    const session = await auth();
    return await withUserMarket(session?.user?.id, async () => {
      const { searchParams } = new URL(req.url);
      const market = parseScreenerMarket(searchParams.get("assetType"));
      const filters = parseFilters(searchParams);
      const sortField = parseSortField(searchParams.get("sortField"));
      const sortDirection =
        (searchParams.get("sortDirection") ?? searchParams.get("sortDir")) ===
        "asc"
          ? "asc"
          : "desc";
      const nextKey = searchParams.get("nextKey") ?? "";
      const pageSize = Math.min(
        50,
        Math.max(10, Number(searchParams.get("pageSize") || 25) || 25),
      );

      const args = {
        market,
        nextKey,
        pageSize,
        filters,
        sortField,
        sortDirection,
      } as const;

      let page: ScreenerPage;
      if (isFutuScreenerConfigured()) {
        try {
          page = await getFutuScreenerPage(args);
        } catch (err) {
          console.warn("[screener] futu failed, fallback:", err);
          page = await getFallbackScreenerPage(args);
        }
      } else {
        page = await getFallbackScreenerPage(args);
      }
      return NextResponse.json(page);
    });
  } catch (err) {
    console.error("screener", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Screener failed",
        rows: [],
        nextKey: "",
        hasMore: false,
        total: 0,
        source: "popular",
      },
      { status: 502 },
    );
  }
}
