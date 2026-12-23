import { describe, expect, it } from "vitest";
import {
  computeInclusiveBarCount,
  formatCompactVolume,
  nearestCandleIndex,
  sumVolumeInRange,
} from "@/components/charts/drawing/chart-measure-math";

const candles = [
  { timestamp: 1000, volume: 100 },
  { timestamp: 2000, volume: 200 },
  { timestamp: 3000, volume: 300 },
  { timestamp: 4000, volume: 400 },
];

describe("nearestCandleIndex", () => {
  it("finds exact and nearest timestamps", () => {
    expect(nearestCandleIndex(candles, 2000)).toBe(1);
    expect(nearestCandleIndex(candles, 2100)).toBe(1);
    expect(nearestCandleIndex(candles, 3500)).toBe(2);
  });

  it("returns -1 for empty or invalid", () => {
    expect(nearestCandleIndex([], 1000)).toBe(-1);
    expect(nearestCandleIndex(candles, Number.NaN)).toBe(-1);
  });
});

describe("computeInclusiveBarCount", () => {
  it("counts inclusive bars for ordered timestamps", () => {
    expect(computeInclusiveBarCount(candles, 1000, 4000)).toBe(4);
    expect(computeInclusiveBarCount(candles, 2000, 3000)).toBe(2);
    expect(computeInclusiveBarCount(candles, 2000, 2000)).toBe(1);
  });

  it("handles reversed timestamps the same", () => {
    expect(computeInclusiveBarCount(candles, 4000, 1000)).toBe(4);
  });

  it("returns null when mapping fails", () => {
    expect(computeInclusiveBarCount([], 1000, 2000)).toBeNull();
    expect(computeInclusiveBarCount(candles, undefined, 2000)).toBeNull();
  });
});

describe("sumVolumeInRange / formatCompactVolume", () => {
  it("sums inclusive volumes", () => {
    expect(sumVolumeInRange(candles, 1000, 4000)).toBe(1000);
    expect(sumVolumeInRange(candles, 2000, 3000)).toBe(500);
  });

  it("returns null when range cannot be mapped", () => {
    expect(sumVolumeInRange([], 1000, 2000)).toBeNull();
  });

  it("formats compact volume like TV", () => {
    expect(formatCompactVolume(1_030_000_000)).toBe("1.03B");
    expect(formatCompactVolume(12_500)).toBe("12.50K");
    expect(formatCompactVolume(42)).toBe("42");
  });
});
