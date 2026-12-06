import { describe, expect, it } from "vitest";
import { mergeCandleBars } from "@/lib/symbol/merge-candle-bars";
import type { OhlcvBar } from "@/lib/types";

function bar(time: number): OhlcvBar {
  return { time, open: 1, high: 1, low: 1, close: 1, volume: 1 };
}

describe("mergeCandleBars", () => {
  it("keeps older load-more bars when soft-refresh returns a recent window", () => {
    const prev = [bar(1), bar(2), bar(3), bar(4), bar(5)];
    const next = [bar(4), bar(5), bar(6)];
    const merged = mergeCandleBars(prev, next, 100);
    expect(merged.map((b) => b.time)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("caps total length", () => {
    const prev = [bar(1), bar(2), bar(3)];
    const next = [bar(3), bar(4)];
    const merged = mergeCandleBars(prev, next, 3);
    expect(merged.map((b) => b.time)).toEqual([2, 3, 4]);
  });
});
