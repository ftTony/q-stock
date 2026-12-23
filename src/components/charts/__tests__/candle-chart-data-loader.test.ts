import { describe, expect, it } from "vitest";
import { countMissingRecentBars } from "@/components/charts/candle-chart-data-loader";

describe("countMissingRecentBars", () => {
  it("counts REST bars absent from the canvas tip", () => {
    const rest = [
      { time: 100 },
      { time: 160 },
      { time: 220 },
      { time: 280 },
      { time: 340 },
    ];
    // Canvas only has the stub open + a live tip — middle missing.
    const canvas = [100_000, 340_000];
    expect(countMissingRecentBars(canvas, rest)).toBe(3);
  });

  it("is zero when canvas already has the recent window", () => {
    const rest = [{ time: 100 }, { time: 160 }, { time: 220 }];
    const canvas = [100_000, 160_000, 220_000];
    expect(countMissingRecentBars(canvas, rest)).toBe(0);
  });

  it("ignores bars outside the recent window", () => {
    const rest = Array.from({ length: 130 }, (_, i) => ({ time: i * 60 }));
    const canvas = rest.slice(-120).map((b) => b.time * 1000);
    expect(countMissingRecentBars(canvas, rest)).toBe(0);
  });
});
