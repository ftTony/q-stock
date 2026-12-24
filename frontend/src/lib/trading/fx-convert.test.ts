import { describe, expect, it } from "vitest";
import {
  computeFxAmounts,
  computeFxBorrowDelta,
} from "@/lib/trading/fx-convert";
import { TradingError } from "@/lib/trading/errors";

describe("computeFxBorrowDelta", () => {
  it("borrows on margin when USD wallet is short", () => {
    expect(
      computeFxBorrowDelta({
        accountType: "margin",
        from: "USD",
        usdWallet: 0,
        fromAmount: 1000,
        buyingPowerUsd: 50_000,
      }),
    ).toBe(1000);
  });

  it("rejects cash when USD wallet is short", () => {
    expect(() =>
      computeFxBorrowDelta({
        accountType: "cash",
        from: "USD",
        usdWallet: 0,
        fromAmount: 1000,
        buyingPowerUsd: 50_000,
      }),
    ).toThrow(TradingError);
    try {
      computeFxBorrowDelta({
        accountType: "cash",
        from: "USD",
        usdWallet: 0,
        fromAmount: 1000,
        buyingPowerUsd: 50_000,
      });
    } catch (e) {
      expect((e as TradingError).code).toBe("INSUFFICIENT_CASH");
    }
  });

  it("rejects when buying power cannot cover shortfall", () => {
    expect(() =>
      computeFxBorrowDelta({
        accountType: "margin",
        from: "USD",
        usdWallet: 0,
        fromAmount: 1000,
        buyingPowerUsd: 100,
      }),
    ).toThrow(TradingError);
  });

  it("does not borrow when converting from non-USD", () => {
    expect(
      computeFxBorrowDelta({
        accountType: "margin",
        from: "HKD",
        usdWallet: 0,
        fromAmount: 1000,
        buyingPowerUsd: 50_000,
      }),
    ).toBe(0);
  });
});

describe("computeFxAmounts", () => {
  it("converts USD to HKD at teaching rate", () => {
    const { toAmount } = computeFxAmounts(1000, 7.8);
    expect(toAmount).toBeCloseTo(7800, 6);
  });
});
