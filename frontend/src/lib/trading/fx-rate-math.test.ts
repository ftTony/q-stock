import { describe, expect, it } from "vitest";
import {
  invertRate,
  resolveTeachingRateFromRows,
} from "@/lib/trading/fx-rate-math";
import { TEACHING_FX_SEED } from "@/lib/trading/fx-rate-seed";
import { TradingError } from "@/lib/trading/errors";

describe("invertRate", () => {
  it("inverts USD/HKD style rates", () => {
    expect(invertRate(7.8)).toBeCloseTo(1 / 7.8, 8);
  });
});

describe("resolveTeachingRateFromRows", () => {
  const day = new Date("2026-11-30T12:00:00.000Z");

  it("resolves USD→HKD from seed rows", () => {
    const q = resolveTeachingRateFromRows("USD", "HKD", TEACHING_FX_SEED, day);
    expect(q.rate).toBeGreaterThan(1);
    expect(q.asOfDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(q.source).toBe("teaching-seed");
  });

  it("resolves HKD→USD by inverting stored USD/HKD", () => {
    const q = resolveTeachingRateFromRows("HKD", "USD", TEACHING_FX_SEED, day);
    expect(q.rate).toBeCloseTo(1 / 7.8, 6);
  });

  it("rejects non-USD-hub pairs", () => {
    expect(() =>
      resolveTeachingRateFromRows("HKD", "CNY", TEACHING_FX_SEED, day),
    ).toThrow(TradingError);
    try {
      resolveTeachingRateFromRows("HKD", "CNY", TEACHING_FX_SEED, day);
    } catch (e) {
      expect((e as TradingError).code).toBe("INVALID_FX_PAIR");
    }
  });

  it("throws NO_FX_RATE when empty", () => {
    expect(() =>
      resolveTeachingRateFromRows("USD", "HKD", [], day),
    ).toThrow(TradingError);
    try {
      resolveTeachingRateFromRows("USD", "HKD", [], day);
    } catch (e) {
      expect((e as TradingError).code).toBe("NO_FX_RATE");
    }
  });
});
