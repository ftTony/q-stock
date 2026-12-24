import { describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({
  default: () => () => null,
}));

vi.mock("@/components/symbol/rail/symbol-rail-depth", () => ({
  SymbolRailDepth: () => null,
}));

vi.mock("@/components/ui/panel-skeleton", () => ({
  RailPanelSkeleton: () => null,
}));

import { marketSectionOrder } from "./symbol-rail-market";

describe("marketSectionOrder", () => {
  it("keeps depth first when funds are not preferred (e.g. crypto)", () => {
    expect(marketSectionOrder(false)).toEqual([
      "depth",
      "funds",
      "chips",
      "short",
    ]);
  });

  it("places funds → depth → chips → short when preferred (stocks / H5)", () => {
    expect(marketSectionOrder(true)).toEqual([
      "funds",
      "depth",
      "chips",
      "short",
    ]);
  });
});
