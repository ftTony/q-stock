import { describe, expect, it, vi } from "vitest";
import {
  buildAnchoredVwapFigures,
  computeAnchoredVwapSeries,
  ensureAvwapOverlay,
} from "@/components/charts/drawing/chart-avwap-overlay";

describe("computeAnchoredVwapSeries", () => {
  it("weights typical price by volume", () => {
    const bars = [
      { timestamp: 1, high: 11, low: 9, close: 10, volume: 100 },
      { timestamp: 2, high: 13, low: 11, close: 12, volume: 100 },
    ];
    // bar0 typical=10, bar1 typical=12 → equal vol → 11 at end
    const series = computeAnchoredVwapSeries(bars, 1);
    expect(series).toHaveLength(2);
    expect(series[0]!.value).toBeCloseTo(10);
    expect(series[1]!.value).toBeCloseTo(11);
  });

  it("falls back to unit volume when missing", () => {
    const bars = [
      { timestamp: 5, high: 2, low: 2, close: 2 },
      { timestamp: 6, high: 4, low: 4, close: 4 },
    ];
    const series = computeAnchoredVwapSeries(bars, 5);
    expect(series[1]!.value).toBeCloseTo(3);
  });

  it("caps long series", () => {
    const bars = Array.from({ length: 5000 }, (_, i) => ({
      timestamp: i,
      high: 1,
      low: 1,
      close: 1,
      volume: 1,
    }));
    expect(computeAnchoredVwapSeries(bars, 0, 100).length).toBeLessThanOrEqual(
      101,
    );
  });
});

describe("buildAnchoredVwapFigures", () => {
  it("draws anchor circle and polyline when axes exist", () => {
    const bars = [
      { timestamp: 10, high: 11, low: 9, close: 10, volume: 1 },
      { timestamp: 20, high: 13, low: 11, close: 12, volume: 1 },
      { timestamp: 30, high: 15, low: 13, close: 14, volume: 1 },
    ];
    const figs = buildAnchoredVwapFigures({
      coordinates: [{ x: 1, y: 2 }],
      overlayPoints: [{ timestamp: 10, value: 10 }],
      bars,
      xAxis: { convertToPixel: (i) => i * 10 },
      yAxis: { convertToPixel: (v) => v },
      dataIndexByTimestamp: (ts) => bars.findIndex((b) => b.timestamp === ts),
    });
    expect(figs.some((f) => f.type === "circle")).toBe(true);
    expect(figs.some((f) => f.type === "line")).toBe(true);
  });
});

describe("ensureAvwapOverlay", () => {
  it("re-registers so figure fixes apply", () => {
    const registerOverlay = vi.fn();
    ensureAvwapOverlay(registerOverlay);
    ensureAvwapOverlay(registerOverlay);
    expect(registerOverlay).toHaveBeenCalledTimes(2);
    expect(registerOverlay.mock.calls[0]![0].name).toBe("anchoredVwap");
  });
});
