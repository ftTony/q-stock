import { beforeEach, describe, expect, it } from "vitest";
import {
  createLocalUserChartIndicator,
  listUserChartIndicators,
  resetUserChartIndicatorCacheForTests,
  upsertLocalUserChartIndicator,
} from "@/components/charts/indicators/chart-user-indicator-store";

describe("chart-user-indicator-store", () => {
  beforeEach(() => {
    resetUserChartIndicatorCacheForTests();
  });

  it("creates and lists locally", () => {
    const row = createLocalUserChartIndicator({ name: "Mine" });
    expect(row.name).toBe("Mine");
    expect(listUserChartIndicators()).toHaveLength(1);
  });

  it("upserts source", () => {
    const row = createLocalUserChartIndicator();
    upsertLocalUserChartIndicator({
      ...row,
      source: "export function calc(bars) { return bars.map(() => ({ v: 1 })); }",
      dirty: true,
    });
    expect(listUserChartIndicators()[0]?.source).toContain("calc");
  });
});
