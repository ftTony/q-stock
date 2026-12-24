import { describe, expect, it } from "vitest";
import { stackBottomTabsForAsset } from "@/components/symbol/page/symbol-stack-bottom-tabs";

describe("stackBottomTabsForAsset", () => {
  it("hides constituents for US stock", () => {
    const ids = stackBottomTabsForAsset("stock", false).map((t) => t.id);
    expect(ids).not.toContain("constituents");
    expect(ids).toContain("trade");
    expect(ids).toContain("news");
  });

  it("shows constituents only for index", () => {
    const ids = stackBottomTabsForAsset("stock", true).map((t) => t.id);
    expect(ids).toContain("constituents");
    expect(ids).not.toContain("trade");
  });

  it("hides constituents for cn / hk equities", () => {
    expect(
      stackBottomTabsForAsset("cn", false).map((t) => t.id),
    ).not.toContain("constituents");
    expect(
      stackBottomTabsForAsset("hk", false).map((t) => t.id),
    ).not.toContain("constituents");
  });
});
