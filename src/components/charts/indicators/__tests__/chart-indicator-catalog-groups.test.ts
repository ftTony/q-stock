import { describe, expect, it } from "vitest";
import { catalogByFamily } from "@/components/charts/indicators/chart-indicator-catalog";
import {
  FAMILY_SUBGROUP_ORDER,
  groupIndicatorList,
  subgroupForIndicator,
} from "@/components/charts/indicators/chart-indicator-catalog-groups";

describe("chart-indicator-catalog-groups", () => {
  it("maps every live catalog id to a known subgroup", () => {
    for (const family of Object.keys(FAMILY_SUBGROUP_ORDER) as Array<
      keyof typeof FAMILY_SUBGROUP_ORDER
    >) {
      for (const row of catalogByFamily(family)) {
        expect(
          subgroupForIndicator(row.id),
          `${row.id} missing subgroup`,
        ).toBeTruthy();
      }
    }
  });

  it("groups trend into averages / channels / other without dropping rows", () => {
    const trend = catalogByFamily("trend");
    const sections = groupIndicatorList(trend, "trend");
    expect(sections.map((s) => s.subgroup)).toEqual([
      "averages",
      "channelsTrails",
      "trendOther",
    ]);
    expect(sections.reduce((n, s) => n + s.rows.length, 0)).toBe(trend.length);
  });

  it("stays flat when family is null (search / favorites)", () => {
    const trend = catalogByFamily("trend").slice(0, 3);
    expect(groupIndicatorList(trend, null)).toEqual([
      { subgroup: null, rows: trend },
    ]);
  });
});
