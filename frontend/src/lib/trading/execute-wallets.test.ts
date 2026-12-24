import { describe, expect, it } from "vitest";
import {
  planBuyWalletDelta,
  planSellWalletDelta,
} from "@/lib/trading/execute-wallet-plan";
import { TradingError } from "@/lib/trading/errors";

describe("planBuyWalletDelta", () => {
  it("rejects hk buy when HKD wallet empty despite large USD", () => {
    expect(() =>
      planBuyWalletDelta({
        accountType: "margin",
        quoteCurrency: "HKD",
        quoteWallet: 0,
        usdWallet: 1_000_000_000,
        notional: 1000,
        borrowed: 0,
      }),
    ).toThrow(TradingError);
    try {
      planBuyWalletDelta({
        accountType: "margin",
        quoteCurrency: "HKD",
        quoteWallet: 0,
        usdWallet: 1_000_000_000,
        notional: 1000,
        borrowed: 0,
      });
    } catch (e) {
      expect((e as TradingError).code).toBe("INSUFFICIENT_CURRENCY");
    }
  });

  it("allows USD margin buy to borrow", () => {
    const plan = planBuyWalletDelta({
      accountType: "margin",
      quoteCurrency: "USD",
      quoteWallet: 100,
      usdWallet: 100,
      notional: 500,
      borrowed: 0,
    });
    expect(plan.walletDelta).toBe(-100);
    expect(plan.borrowDelta).toBe(400);
  });
});

describe("planSellWalletDelta", () => {
  it("credits quote wallet fully without auto-repay", () => {
    const plan = planSellWalletDelta({
      quoteCurrency: "HKD",
      notional: 100,
      borrowed: 500,
    });
    expect(plan.walletDelta).toBe(100);
    expect(plan.borrowDelta).toBe(0);
    expect(plan.borrowedAfter).toBe(500);
  });
});
