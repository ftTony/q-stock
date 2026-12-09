import { describe, expect, it, vi } from "vitest";
import {
  MIRROR_Y_AXIS_ID,
  applyChartYAxisOverride,
} from "@/components/charts/candle-chart-y-axis";

describe("applyChartYAxisOverride", () => {
  it("sets percentage scale on the right and removes mirror", () => {
    const chart = {
      setOffsetRightDistance: vi.fn(),
      overrideYAxis: vi.fn(),
      createYAxis: vi.fn(),
      removeYAxis: vi.fn(),
      getYAxes: vi.fn(() => []),
    };
    applyChartYAxisOverride(chart, {
      fillParent: true,
      reverse: false,
      leftScale: "off",
      rightScale: "percentage",
    });
    expect(chart.overrideYAxis).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "percentage",
        position: "right",
        reverse: false,
        inside: true,
      }),
    );
    expect(chart.removeYAxis).toHaveBeenCalledWith({ id: MIRROR_Y_AXIS_ID });
    expect(chart.createYAxis).not.toHaveBeenCalled();
  });

  it("creates left mirror with a different scale when both sides are on", () => {
    const chart = {
      overrideYAxis: vi.fn(),
      createYAxis: vi.fn(() => MIRROR_Y_AXIS_ID),
      removeYAxis: vi.fn(),
      getYAxes: vi.fn(() => []),
    };
    applyChartYAxisOverride(chart, {
      fillParent: false,
      reverse: true,
      leftScale: "percentage",
      rightScale: "normal",
    });
    expect(chart.overrideYAxis).toHaveBeenCalledWith(
      expect.objectContaining({
        position: "right",
        name: "normal",
        reverse: true,
      }),
    );
    expect(chart.createYAxis).toHaveBeenCalledWith(
      expect.objectContaining({
        id: MIRROR_Y_AXIS_ID,
        position: "left",
        name: "percentage",
        reverse: true,
        inside: true,
      }),
    );
  });

  it("moves the primary axis to the left when only left is on", () => {
    const chart = {
      overrideYAxis: vi.fn(),
      createYAxis: vi.fn(),
      removeYAxis: vi.fn(),
      getYAxes: vi.fn(() => []),
    };
    applyChartYAxisOverride(chart, {
      fillParent: false,
      reverse: false,
      leftScale: "normal",
      rightScale: "off",
    });
    expect(chart.overrideYAxis).toHaveBeenCalledWith(
      expect.objectContaining({ position: "left", name: "normal" }),
    );
    expect(chart.removeYAxis).toHaveBeenCalledWith({ id: MIRROR_Y_AXIS_ID });
  });
});
