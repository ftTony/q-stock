import { describe, expect, it } from "vitest";
import {
  CHART_BAR_SPACE_LIMIT,
  DEFAULT_BAR_SPACE,
  MIN_BAR_SPACE,
  chartLayoutWithBarSpaceLimit,
} from "@/components/charts/candle-chart-view-density";

describe("candle-chart-view-density", () => {
  it("exports default and min bar space", () => {
    expect(DEFAULT_BAR_SPACE).toBe(10);
    expect(MIN_BAR_SPACE).toBe(6);
    expect(CHART_BAR_SPACE_LIMIT.min).toBe(MIN_BAR_SPACE);
  });

  it("chartLayoutWithBarSpaceLimit merges base and sets min", () => {
    const layout = chartLayoutWithBarSpaceLimit({
      yAxis: { gap: { top: 0.02, bottom: 0.08 } },
    });
    expect(layout.barSpaceLimit.min).toBe(MIN_BAR_SPACE);
    expect(layout.yAxis).toEqual({ gap: { top: 0.02, bottom: 0.08 } });
  });

  it("chartLayoutWithBarSpaceLimit works without base", () => {
    const layout = chartLayoutWithBarSpaceLimit();
    expect(layout.barSpaceLimit).toEqual(CHART_BAR_SPACE_LIMIT);
  });
});
