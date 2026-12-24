import { describe, expect, it } from "vitest";
import {
  isUsdHubPair,
  quoteCurrencyFor,
} from "@/lib/trading/currencies";

describe("quoteCurrencyFor", () => {
  it("maps asset types to settlement currencies", () => {
    expect(quoteCurrencyFor("stock")).toBe("USD");
    expect(quoteCurrencyFor("hk")).toBe("HKD");
    expect(quoteCurrencyFor("cn")).toBe("CNY");
    expect(quoteCurrencyFor("crypto")).toBe("USDT");
  });
});

describe("isUsdHubPair", () => {
  it("allows only USD-crossed pairs", () => {
    expect(isUsdHubPair("USD", "HKD")).toBe(true);
    expect(isUsdHubPair("HKD", "USD")).toBe(true);
    expect(isUsdHubPair("HKD", "CNY")).toBe(false);
    expect(isUsdHubPair("USD", "USD")).toBe(false);
  });
});
