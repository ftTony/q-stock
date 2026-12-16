import { describe, expect, it } from "vitest";
import { buildCandleFeaturesFromBars } from "@/lib/ai/context/candle-features";
import type { OhlcvBar } from "@/lib/types";

function bar(day: number, close: number): OhlcvBar {
  return {
    time: day * 86_400,
    open: close,
    high: close + 1,
    low: close - 1,
    close,
    volume: 1000,
  };
}

describe("buildCandleFeaturesFromBars time window", () => {
  const bars = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => bar(d, 100 + d));

  it("slices by fromMs/toMs before capping", () => {
    const f = buildCandleFeaturesFromBars(bars, 90, {
      fromMs: 3 * 86_400 * 1000,
      toMs: 5 * 86_400 * 1000,
    });
    expect(f.barCount).toBe(3);
    expect(f.lastClose).toBe(105);
  });

  it("still caps recentBars at 12 inside a wide window", () => {
    const wide = Array.from({ length: 40 }, (_, i) => bar(i + 1, 50 + i));
    const f = buildCandleFeaturesFromBars(wide, 90, {
      fromMs: 1 * 86_400 * 1000,
      toMs: 40 * 86_400 * 1000,
    });
    expect(f.barCount).toBe(40);
    expect(f.recentBars.length).toBeLessThanOrEqual(12);
  });

  it("ignores invalid window and uses full series", () => {
    const f = buildCandleFeaturesFromBars(bars, 90, {
      fromMs: Number.NaN,
      toMs: 1,
    });
    expect(f.barCount).toBe(8);
  });
});
