import { describe, expect, it } from "vitest";
import {
  resolveChartRegion,
  sliceBarsByRegionMs,
  type RegionBar,
} from "@/components/charts/chart-region-select";

const bars: RegionBar[] = [
  { time: 100, close: 10 },
  { time: 200, close: 11 },
  { time: 300, close: 12 },
  { time: 400, close: 13 },
];

describe("resolveChartRegion", () => {
  it("maps timestamp range to inclusive bars", () => {
    const r = resolveChartRegion({
      bars,
      fromMs: 200_000,
      toMs: 350_000,
    });
    expect(r).toEqual({
      fromMs: 200_000,
      toMs: 300_000,
      barCount: 2,
    });
  });

  it("swaps inverted time range", () => {
    const r = resolveChartRegion({
      bars,
      fromMs: 400_000,
      toMs: 100_000,
    });
    expect(r?.fromMs).toBe(100_000);
    expect(r?.toMs).toBe(400_000);
    expect(r?.barCount).toBe(4);
  });

  it("rejects empty or no-overlap ranges", () => {
    expect(
      resolveChartRegion({ bars, fromMs: 500_000, toMs: 600_000 }),
    ).toBeNull();
    expect(resolveChartRegion({ bars: [], fromMs: 0, toMs: 1 })).toBeNull();
    expect(
      resolveChartRegion({
        bars,
        fromMs: Number.NaN,
        toMs: 200_000,
      }),
    ).toBeNull();
  });
});

describe("sliceBarsByRegionMs", () => {
  it("filters inclusive ms window", () => {
    expect(
      sliceBarsByRegionMs(bars, 200_000, 300_000).map((b) => b.time),
    ).toEqual([200, 300]);
  });
});
