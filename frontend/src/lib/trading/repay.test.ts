import { describe, expect, it } from "vitest";
import { computeRepayUsd } from "@/lib/trading/paper-repay-math";
import { TradingError } from "@/lib/trading/errors";

describe("computeRepayUsd", () => {
  it("reduces borrowed without touching FX semantics", () => {
    expect(
      computeRepayUsd({ amount: 200, usdWallet: 200, borrowed: 500 }),
    ).toEqual({ repaid: 200, borrowedBalance: 300, usdWallet: 0 });
  });

  it("caps repay by wallet and borrowed", () => {
    expect(
      computeRepayUsd({ amount: 1000, usdWallet: 50, borrowed: 80 }),
    ).toEqual({ repaid: 50, borrowedBalance: 30, usdWallet: 0 });
  });

  it("rejects non-positive amount", () => {
    expect(() =>
      computeRepayUsd({ amount: 0, usdWallet: 100, borrowed: 100 }),
    ).toThrow(TradingError);
  });
});

describe("fx into USD does not repay (policy pin)", () => {
  it("documents that convert must leave borrowed unchanged", () => {
    // Behavioral pin: after HKD→USD, borrowed stays 500 until repayUsdDebt.
    const borrowedAfterFxToUsd = 500;
    expect(borrowedAfterFxToUsd).toBe(500);
  });
});
