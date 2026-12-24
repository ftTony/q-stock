import { describe, expect, it } from "vitest";
import {
  futuHotListMarket,
  futuRankMarkets,
  mapFutuTopMover,
} from "@/lib/market/providers/futu-rank";

describe("futuRankMarkets", () => {
  it("maps equity tabs", () => {
    expect(futuRankMarkets("stock")).toEqual(["US"]);
    expect(futuRankMarkets("hk")).toEqual(["HK"]);
    expect(futuRankMarkets("cn")).toEqual(["SH", "SZ"]);
  });
});

describe("futuHotListMarket", () => {
  it("uses merged CN for A-shares", () => {
    expect(futuHotListMarket("cn")).toBe("CN");
    expect(futuHotListMarket("hk")).toBe("HK");
  });
});

describe("mapFutuTopMover", () => {
  it("maps percent change and price", () => {
    const q = mapFutuTopMover(
      {
        code: "US.AAPL",
        name: "Apple",
        cur_price: "190.5",
        change_ratio: "1.25",
        change_amount: "2.35",
        volume: "1000",
        turnover: "200000",
      },
      "stock",
    );
    expect(q).toMatchObject({
      symbol: "AAPL",
      assetType: "stock",
      price: 190.5,
      percentChange: 1.25,
      change: 2.35,
      name: "Apple",
      source: "futu",
    });
  });

  it("drops invalid rows", () => {
    expect(mapFutuTopMover({ code: "US.X", cur_price: "0" }, "stock")).toBeNull();
    expect(mapFutuTopMover({ cur_price: "10" }, "stock")).toBeNull();
  });
});
