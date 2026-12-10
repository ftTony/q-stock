import { describe, expect, it } from "vitest";
import { mapFutuShortItem } from "@/lib/market/providers/futu-short";

describe("mapFutuShortItem", () => {
  it("maps US short_percent + close", () => {
    const row = mapFutuShortItem({
      timestamp_str: "2026-11-20",
      short_percent: 15.103,
      close_price: 342.56,
      total_shares_short: 12_187_196,
      volume: 80_692_545,
    });
    expect(row).toMatchObject({
      timestamp: "2026-11-20",
      rate: 15.103,
      close: 342.56,
      amount: 12_187_196,
      totalAmount: 80_692_545,
      balance: null,
    });
  });

  it("maps HK short share ratio when percent missing", () => {
    const row = mapFutuShortItem({
      timestamp_str: "2026-11-23",
      shares_traded: 10_000,
      short_sell_shares_traded: 1_500,
      close_price: 334.8,
      short_sell_turnover: 657_993_820,
    });
    expect(row?.rate).toBeCloseTo(15, 5);
    expect(row?.close).toBe(334.8);
    expect(row?.amount).toBe(1_500);
    expect(row?.totalAmount).toBe(657_993_820);
  });

  it("returns null without a date", () => {
    expect(mapFutuShortItem({ close_price: 1, short_percent: 2 })).toBeNull();
  });
});
