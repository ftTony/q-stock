import { describe, expect, it } from "vitest";
import { sumWalletsInReportingUsd } from "@/lib/trading/reporting-equity";

describe("sumWalletsInReportingUsd", () => {
  it("folds HKD into USD at teaching rate", () => {
    const total = sumWalletsInReportingUsd(
      [
        { currency: "USD", balance: 1000 },
        { currency: "HKD", balance: 780 },
        { currency: "CNY", balance: 0 },
        { currency: "USDT", balance: 0 },
      ],
      new Map([
        ["HKD", 7.8],
        ["CNY", 7.2],
        ["USDT", 1],
      ]),
    );
    expect(total).toBeCloseTo(1100, 6);
  });
});
