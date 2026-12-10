import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  isExpectedEmptyBookMessage,
  isUpstreamConnectMessage,
} from "@/lib/market/book-empty";
import { fetchFutuShort } from "@/lib/market/providers/futu-short";
import { fetchLbShort } from "@/lib/market/providers/longbridge-research";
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
      if (assetType === "crypto" || assetType === "cn") {
        return NextResponse.json({
          rows: [],
          unavailable: true,
          reason: "empty_book",
        });
      }

      const errors: string[] = [];
      try {
        const rows = await fetchLbShort(symbol, assetType, 30);
        return NextResponse.json({ rows, source: "longbridge" });
      } catch (err) {
        errors.push(
          `longbridge: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      try {
        const rows = await fetchFutuShort(symbol, assetType, 30);
        return NextResponse.json({ rows, source: "futu" });
      } catch (err) {
        errors.push(
          `futu: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      const joined = errors.join(" | ");
      if (isExpectedEmptyBookMessage(joined)) {
        return NextResponse.json({
          rows: [],
          unavailable: true,
          reason: "empty_book",
        });
      }
      if (isUpstreamConnectMessage(joined)) {
        console.warn("[short] upstream connect");
        return NextResponse.json({
          rows: [],
          unavailable: true,
          reason: "upstream",
        });
      }
      console.warn("[short]", joined);
      return NextResponse.json({
        rows: [],
        unavailable: true,
        reason: "empty_book",
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "short failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
