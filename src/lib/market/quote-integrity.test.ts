import { describe, expect, it } from "vitest";
import {
  mergeQuoteIntegrity,
  validateQuoteIngress,
} from "@/lib/market/quote-integrity";
import type { Quote } from "@/lib/types";

function quote(overrides: Partial<Quote>): Quote {
  return {
    symbol: "AAPL",
    assetType: "stock",
    price: 100,
    change: 1,
    percentChange: 1,
    high: 101,
    low: 99,
    open: 99,
    previousClose: 99,
    timestamp: 1_700_000_000,
    ...overrides,
  };
}

describe("quote integrity", () => {
  it("rejects mismatched symbol and asset", () => {
    expect(validateQuoteIngress(quote({ symbol: "MSFT" }), quote({}), "ws")).toEqual({
      accepted: false,
      reason: "symbol",
    });
  });

  it("rejects negative and NaN prices", () => {
    expect(validateQuoteIngress(quote({ price: -1 }), null, "rest")).toEqual({
      accepted: false,
      reason: "invalid",
    });
    expect(validateQuoteIngress(quote({ price: Number.NaN }), null, "rest")).toEqual({
      accepted: false,
      reason: "invalid",
    });
  });

  it("rejects older timestamps", () => {
    const prev = quote({ timestamp: 1_700_000_100 });
    expect(validateQuoteIngress(quote({ timestamp: 1_700_000_050 }), prev, "rest")).toEqual({
      accepted: false,
      reason: "older",
    });
  });

  it("rejects timestamps more than five minutes in the future", () => {
    expect(
      validateQuoteIngress(
        quote({ timestamp: 1_700_000_301 }),
        null,
        "rest",
        1_700_000_000,
      ),
    ).toEqual({ accepted: false, reason: "future" });
  });

  it("rejects implausible primary price jumps", () => {
    expect(
      validateQuoteIngress(
        quote({ price: 200, previousClose: 100 }),
        null,
        "rest",
      ),
    ).toEqual({ accepted: false, reason: "anomaly" });
  });

  it("allows extended-session values to differ from the regular close", () => {
    expect(
      validateQuoteIngress(
        quote({ price: 200, previousClose: 100, activeSession: "post" }),
        null,
        "rest",
      ),
    ).toEqual(expect.objectContaining({ accepted: true }));
  });

  it("preserves newer known-good data and extended fields", () => {
    const prev = quote({
      timestamp: 1_700_000_100,
      quoteSource: "ws",
      postMarket: { price: 101, change: 1, percentChange: 1, timestamp: 1_700_000_100 },
    });
    expect(
      mergeQuoteIntegrity(
        prev,
        quote({ timestamp: 1_700_000_100, quoteSource: "rest" }),
        "rest",
      ),
    ).toBe(prev);

    const next = mergeQuoteIntegrity(
      prev,
      quote({ timestamp: 1_700_000_110, quoteSource: "ws" }),
      "ws",
    );
    expect(next?.postMarket?.price).toBe(101);
  });
});
