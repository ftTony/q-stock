import { describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({
  default: () => () => null,
}));

vi.mock("@/components/symbol/rail/symbol-rail-depth", () => ({
  SymbolRailDepth: () => null,
}));

import { marketSectionOrder } from "./symbol-rail-market";

describe("marketSectionOrder", () => {
  it("keeps the depth panel before funds by default", () => {
    expect(marketSectionOrder(false)).toEqual([
      "depth",
      "funds",
      "short",
      "chips",
    ]);
  });

  it("places funds before depth when requested for mobile", () => {
    expect(marketSectionOrder(true)).toEqual([
      "funds",
      "depth",
      "short",
      "chips",
    ]);
  });
});
