import { describe, expect, it } from "vitest";
import {
  balanceLabelSides,
  layoutDonutLabels,
  spreadLabelYs,
} from "@/components/symbol/panels/symbol-funds-donut-layout";

describe("spreadLabelYs", () => {
  it("pushes colliding labels apart", () => {
    expect(spreadLabelYs([40, 42, 44, 46], 14, 12, 212)).toEqual([
      40, 54, 68, 82,
    ]);
  });

  it("pulls stack up when overflowing maxY", () => {
    const ys = spreadLabelYs([180, 182, 184, 186], 14, 12, 200);
    expect(ys[ys.length - 1]).toBe(200);
    for (let i = 1; i < ys.length; i++) {
      expect(ys[i]! - ys[i - 1]!).toBeGreaterThanOrEqual(14);
    }
  });
});

describe("balanceLabelSides", () => {
  it("moves excess left labels onto the right", () => {
    // 4 left-ish + 1 right-ish → should end with left <= right (move 2).
    const mids = [
      (-Math.PI * 2) / 3,
      (-Math.PI * 2) / 3 + 0.08,
      (-Math.PI * 2) / 3 + 0.16,
      (-Math.PI * 2) / 3 + 0.24,
      Math.PI / 6,
    ];
    const sides = balanceLabelSides(mids);
    const left = sides.filter((r) => !r).length;
    const right = sides.filter((r) => r).length;
    expect(left).toBeLessThanOrEqual(right);
    expect(right).toBeGreaterThanOrEqual(3);
  });
});

describe("layoutDonutLabels", () => {
  it("keeps left labels near the ring and balances sides", () => {
    const arcs = [
      { key: "a", mid: (-Math.PI * 2) / 3, pct: 7.49, color: "r" },
      { key: "b", mid: (-Math.PI * 2) / 3 + 0.08, pct: 0.38, color: "r" },
      { key: "c", mid: (-Math.PI * 2) / 3 + 0.16, pct: 1.5, color: "r" },
      { key: "d", mid: (-Math.PI * 2) / 3 + 0.24, pct: 7.33, color: "r" },
      { key: "e", mid: Math.PI / 5, pct: 28, color: "g" },
    ];
    const placed = layoutDonutLabels(arcs, {
      cx: 140,
      cy: 112,
      rOut: 62,
      labelGap: 18,
      minGap: 13,
    });
    const left = placed.filter((p) => !p.right);
    const right = placed.filter((p) => p.right);
    expect(left.length).toBeLessThanOrEqual(right.length);
    for (const p of left) {
      expect(Math.abs(p.labelX - (140 - 62))).toBeLessThanOrEqual(20);
    }
  });
});
