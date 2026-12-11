import { describe, expect, it } from "vitest";
import {
  INDICATOR_CATALOG,
  INDICATOR_FAMILIES,
  canEnableIndicator,
  catalogByFamily,
  familiesWithEntries,
  indicatorWhenKey,
  MAX_USER_INDICATORS,
} from "@/components/charts/indicators/chart-indicator-catalog";

const CORE_FIVE = ["ma", "ema", "boll", "rsi", "macd"] as const;
const EXTRA_MA = ["sma", "rma", "zlema", "vidya", "trama"] as const;
const EXTRA_VOL = ["pvo", "volOsc", "nvi", "vfi", "kvo"] as const;

describe("chart-indicator-catalog", () => {
  it("each entry has exactly one known family and unique id", () => {
    const known = new Set(INDICATOR_FAMILIES);
    for (const row of INDICATOR_CATALOG) {
      expect(known.has(row.family)).toBe(true);
      expect(row.id.length).toBeGreaterThan(0);
      expect(row.engineName.length).toBeGreaterThan(0);
      expect(row.descriptionKey.length).toBeGreaterThan(0);
      expect(row.comingSoon).toBeFalsy();
    }
    const ids = INDICATOR_CATALOG.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(55);
  });

  it("includes core toolbar indicators and requested MA / volume extras", () => {
    const ids = new Set(INDICATOR_CATALOG.map((r) => r.id));
    for (const id of CORE_FIVE) expect(ids.has(id)).toBe(true);
    for (const id of EXTRA_MA) expect(ids.has(id)).toBe(true);
    for (const id of EXTRA_VOL) expect(ids.has(id)).toBe(true);
  });

  it("lists every family that has catalog rows (no empty structure family)", () => {
    const listed = familiesWithEntries();
    expect(listed).not.toContain("structure" as never);
    expect(listed.length).toBe(INDICATOR_FAMILIES.length);
    for (const family of listed) {
      expect(catalogByFamily(family).length).toBeGreaterThan(0);
    }
  });

  it("rejects unknown ids; enforces concurrent bound", () => {
    expect(canEnableIndicator(new Set(), "extra-fake")).toBe(false);
    expect(canEnableIndicator(new Set(), "atr")).toBe(true);
    const enabled = new Set(["ma", "ema"]);
    expect(canEnableIndicator(enabled, "boll", 2)).toBe(false);
    expect(canEnableIndicator(enabled, "ma", 2)).toBe(true);
    expect(canEnableIndicator(enabled, "boll", MAX_USER_INDICATORS)).toBe(
      true,
    );
  });

  it("derives when-to-use message keys from descriptionKey", () => {
    const ma = INDICATOR_CATALOG.find((r) => r.id === "ma");
    expect(ma).toBeTruthy();
    expect(indicatorWhenKey(ma!)).toBe("indicatorWhenMa");
  });
});
