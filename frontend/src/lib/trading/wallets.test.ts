import { describe, expect, it } from "vitest";
import {
  assertNonNegativeBalance,
  seedWalletBalances,
} from "@/lib/trading/wallets";
import { INITIAL_CASH } from "@/lib/trading/account";

describe("assertNonNegativeBalance", () => {
  it("allows zero result", () => {
    expect(() => assertNonNegativeBalance(10, -10)).not.toThrow();
  });

  it("rejects negative result", () => {
    expect(() => assertNonNegativeBalance(10, -11)).toThrow(/insufficient/i);
  });
});

describe("seedWalletBalances", () => {
  it("seeds USD only", () => {
    expect(seedWalletBalances(INITIAL_CASH)).toEqual([
      { currency: "USD", balance: INITIAL_CASH },
      { currency: "HKD", balance: 0 },
      { currency: "CNY", balance: 0 },
      { currency: "USDT", balance: 0 },
    ]);
  });
});
