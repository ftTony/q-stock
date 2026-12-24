import { describe, expect, it } from "vitest";
import {
  isExpectedEmptyBookMessage,
  isUpstreamConnectMessage,
} from "@/lib/market/book-empty";
import { expectLiveDepthBook } from "@/lib/market/session";

describe("isExpectedEmptyBookMessage", () => {
  it("matches broker empty depth / trades / short / capital", () => {
    expect(
      isExpectedEmptyBookMessage(
        "Depth failed: longbridge: No depth for NVDA.US | futu: No depth for US.NVDA",
      ),
    ).toBe(true);
    expect(isExpectedEmptyBookMessage("No trades for AAPL.US")).toBe(true);
    expect(isExpectedEmptyBookMessage("No short data for BULL.US")).toBe(true);
    expect(isExpectedEmptyBookMessage("No capital data for 700.HK")).toBe(true);
  });

  it("does not match infra faults", () => {
    expect(isExpectedEmptyBookMessage("connect timeout")).toBe(false);
    expect(isExpectedEmptyBookMessage("No broker configured for depth")).toBe(
      false,
    );
  });
});

describe("isUpstreamConnectMessage", () => {
  it("matches Longbridge Connect URL errors", () => {
    expect(
      isUpstreamConnectMessage(
        "error sending request for url (https://openapi.longbridge.cn/v1/quote/short-trades/us?symbol=BULL.US): client error (Connect)",
      ),
    ).toBe(true);
  });

  it("ignores empty-book messages", () => {
    expect(isUpstreamConnectMessage("No short data for BULL.US")).toBe(false);
  });
});

describe("expectLiveDepthBook", () => {
  it("US regular only", () => {
    // Monday 2026-12-07 15:00 UTC = 10:00 ET
    const regular = new Date("2026-12-07T15:00:00Z");
    expect(expectLiveDepthBook("stock", regular)).toBe(true);
    // Monday 22:00 UTC = 17:00 ET post
    const post = new Date("2026-12-07T22:00:00Z");
    expect(expectLiveDepthBook("stock", post)).toBe(false);
    // Saturday
    const weekend = new Date("2026-12-05T15:00:00Z");
    expect(expectLiveDepthBook("stock", weekend)).toBe(false);
  });

  it("HK/CN follow regular session", () => {
    // HK lunch Mon
    const lunch = new Date("2026-12-07T04:30:00Z"); // 12:30 HKT
    expect(expectLiveDepthBook("hk", lunch)).toBe(false);
    // HK morning Mon 10:00 HKT = 02:00 UTC
    const am = new Date("2026-12-07T02:00:00Z");
    expect(expectLiveDepthBook("hk", am)).toBe(true);
  });
});
