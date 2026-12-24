import { describe, expect, it } from "vitest";
import {
  classifyQuoteFreshness,
  quoteTimestampMs,
} from "@/lib/market/quote-freshness";

describe("quoteTimestampMs", () => {
  it("normalizes seconds and milliseconds", () => {
    expect(quoteTimestampMs(1_700_000_000)).toBe(1_700_000_000_000);
    expect(quoteTimestampMs(1_700_000_000_000)).toBe(1_700_000_000_000);
  });
});

describe("classifyQuoteFreshness", () => {
  it("reports live only with healthy push and a recent receipt", () => {
    expect(
      classifyQuoteFreshness({
        quoteTimestamp: 1_700_000_000,
        lastValidRxAt: 1_700_000_000_000,
        now: 1_700_000_030_000,
        online: true,
        wsConnected: true,
        wsPush: true,
        wsDegraded: false,
      }),
    ).toBe("live");
  });

  it("reports delayed after 90 seconds without a recent receipt", () => {
    expect(
      classifyQuoteFreshness({
        quoteTimestamp: 1_700_000_000,
        lastValidRxAt: 1_700_000_000_000,
        now: 1_700_000_090_000,
        online: true,
        wsConnected: true,
        wsPush: true,
        wsDegraded: false,
      }),
    ).toBe("delayed");
  });

  it("reports offline when browser is offline", () => {
    expect(
      classifyQuoteFreshness({
        quoteTimestamp: 1_700_000_000,
        lastValidRxAt: 1_700_000_000_000,
        now: 1_700_000_001_000,
        online: false,
        wsConnected: true,
        wsPush: true,
        wsDegraded: false,
      }),
    ).toBe("offline");
  });

  it("reports delayed for a cache quote older than five minutes", () => {
    expect(
      classifyQuoteFreshness({
        quoteTimestamp: 1_700_000_000,
        lastValidRxAt: 1_700_300_000,
        now: 1_700_300_000,
        online: true,
        wsConnected: false,
        wsPush: false,
        wsDegraded: true,
      }),
    ).toBe("delayed");
  });
});
