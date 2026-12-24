import { describe, expect, it } from "vitest";
import { recentTabHoverTitle } from "@/components/symbol/page/recent-tab-hover-title";

describe("recentTabHoverTitle", () => {
  it("falls back to name · symbol without a quote", () => {
    expect(
      recentTabHoverTitle(
        { symbol: "AAPL", assetType: "stock" },
        "苹果",
        null,
      ),
    ).toBe("苹果 · AAPL");
  });

  it("appends price and signed percent change", () => {
    expect(
      recentTabHoverTitle(
        { symbol: "AAPL", assetType: "stock" },
        "苹果",
        { price: 278.42, percentChange: 1.24 },
        "en-US",
      ),
    ).toBe("苹果 · AAPL  278.42  +1.24%");
  });

  it("formats negative change without a plus sign", () => {
    expect(
      recentTabHoverTitle(
        { symbol: "AAPL", assetType: "stock" },
        undefined,
        { price: 100, percentChange: -2.5 },
        "en-US",
      ),
    ).toBe("AAPL  100  -2.50%");
  });
});
