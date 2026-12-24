import { describe, expect, it } from "vitest";
import { normalizeChartPrefs } from "@/lib/chart/user-chart-prefs";

describe("normalizeChartPrefs", () => {
  it("returns empty defaults for garbage", () => {
    expect(normalizeChartPrefs(null).indicatorFavorites).toEqual([]);
    expect(normalizeChartPrefs("x").indicatorFavorites).toEqual([]);
  });

  it("caps and filters ids", () => {
    const ids = Array.from({ length: 40 }, (_, i) => `id${i}`);
    const prefs = normalizeChartPrefs({
      indicatorFavorites: [...ids, "", 12],
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(prefs.indicatorFavorites).toHaveLength(32);
    expect(prefs.updatedAt).toBe("2026-01-01T00:00:00.000Z");
  });
});
