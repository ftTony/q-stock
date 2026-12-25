import { describe, expect, it } from "vitest";
import { clampPaneSize } from "@/hooks/use-pane-resize";

describe("clampPaneSize", () => {
  it("clamps to min/max and rounds", () => {
    expect(clampPaneSize(10, 180, 420)).toBe(180);
    expect(clampPaneSize(500, 180, 420)).toBe(420);
    expect(clampPaneSize(260.6, 180, 420)).toBe(261);
  });

  it("accepts a max function", () => {
    expect(clampPaneSize(999, 220, () => 400)).toBe(400);
  });
});
