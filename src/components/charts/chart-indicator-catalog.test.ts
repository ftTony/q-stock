import { describe, expect, it } from "vitest";
import {
  INDICATOR_CATALOG,
  INDICATOR_FAMILIES,
  canEnableIndicator,
  catalogByFamily,
  familiesWithEntries,
  MAX_USER_INDICATORS,
} from "@/components/charts/chart-indicator-catalog";

const CORE_FIVE = ["ma", "ema", "boll", "rsi", "macd"] as const;

describe("chart-indicator-catalog", () => {
  it("each entry has exactly one known family", () => {
    const known = new Set(INDICATOR_FAMILIES);
    for (const row of INDICATOR_CATALOG) {
      expect(known.has(row.family)).toBe(true);
      expect(row.id.length).toBeGreaterThan(0);
      expect(row.engineName.length).toBeGreaterThan(0);
      expect(row.descriptionKey.length).toBeGreaterThan(0);
    }
    const ids = INDICATOR_CATALOG.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes the existing five toolbar indicators", () => {
    const ids = new Set(INDICATOR_CATALOG.map((r) => r.id));
    for (const id of CORE_FIVE) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it("lists every family that has catalog rows", () => {
    const listed = familiesWithEntries();
    expect(listed).toContain("structure");
    expect(listed.length).toBe(INDICATOR_FAMILIES.length);
    for (const family of listed) {
      expect(catalogByFamily(family).length).toBeGreaterThan(0);
    }
  });

  it("rejects unknown and comingSoon ids; enforces concurrent bound", () => {
    expect(canEnableIndicator(new Set(), "extra-fake")).toBe(false);
    expect(canEnableIndicator(new Set(), "atr")).toBe(false);
    const enabled = new Set(["ma", "ema"]);
    expect(canEnableIndicator(enabled, "boll", 2)).toBe(false);
    expect(canEnableIndicator(enabled, "ma", 2)).toBe(true);
    expect(canEnableIndicator(enabled, "boll", MAX_USER_INDICATORS)).toBe(
      true,
    );
  });
});
