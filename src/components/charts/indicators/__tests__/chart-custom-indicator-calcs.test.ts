import { describe, expect, it } from "vitest";
import {
  atrSeries,
  emaSeries,
  cvdSeries,
  hvCloseToCloseSeries,
  lsmaSeries,
  trueRange,
  volumeDeltaSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";
import {
  ensureCustomIndicators,
  resetCustomIndicatorsForTests,
} from "@/components/charts/indicators/chart-custom-indicators";

describe("chart-custom-indicator-calcs", () => {
  it("computes true range and ATR length", () => {
    const bars: Bar[] = [
      { open: 10, high: 12, low: 9, close: 11 },
      { open: 11, high: 13, low: 10, close: 12 },
      { open: 12, high: 14, low: 11, close: 13 },
      { open: 13, high: 15, low: 12, close: 14 },
      { open: 14, high: 16, low: 13, close: 15 },
    ];
    expect(trueRange(bars[1], bars[0])).toBeGreaterThan(0);
    const atr = atrSeries(bars, 3);
    expect(atr.length).toBe(bars.length);
    expect(atr[2]).not.toBeNull();
  });

  it("emaSeries seeds after period", () => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8];
    const ema = emaSeries(values, 3);
    expect(ema[1]).toBeNull();
    expect(ema[2]).not.toBeNull();
    expect(ema[7]).not.toBeNull();
  });

  it("lsmaSeries and hvCloseToClose produce finite tails", () => {
    const values = Array.from({ length: 40 }, (_, i) => 100 + i * 0.5);
    const lsma = lsmaSeries(values, 10);
    expect(lsma[9]).not.toBeNull();
    expect(Number.isFinite(lsma[39]!)).toBe(true);
    const hv = hvCloseToCloseSeries(values, 10);
    expect(hv[10]).not.toBeNull();
    expect(hv[39]!).toBeGreaterThan(0);
  });

  it("volumeDelta and cvd follow candle direction", () => {
    const bars: Bar[] = [
      { open: 10, high: 11, low: 9, close: 11, volume: 100 },
      { open: 11, high: 12, low: 10, close: 10, volume: 50 },
      { open: 10, high: 10.5, low: 9.5, close: 10, volume: 20 },
    ];
    expect(volumeDeltaSeries(bars)).toEqual([100, -50, 0]);
    expect(cvdSeries(bars)).toEqual([100, 50, 50]);
  });
});

describe("ensureCustomIndicators", () => {
  it("registers once and is idempotent", () => {
    resetCustomIndicatorsForTests();
    const names: string[] = [];
    const register = (t: { name: string }) => {
      names.push(t.name);
    };
    ensureCustomIndicators(register);
    const first = names.length;
    expect(first).toBeGreaterThan(20);
    expect(names).toContain("ATR");
    expect(names).toContain("RMA");
    expect(names).toContain("ZLEMA");
    expect(names).toContain("VIDYA");
    expect(names).toContain("TRAMA");
    expect(names).toContain("PVO");
    expect(names).toContain("KVO");
    expect(names).toContain("PREDRANGE");
    expect(names).toContain("CHANDELIER");
    expect(names).toContain("CKSTOP");
    expect(names).toContain("ALLIGATOR");
    expect(names).toContain("STDERR");
    expect(names).toContain("GMMA");
    expect(names).toContain("TII");
    expect(names).toContain("ASI");
    expect(names).toContain("LSMA");
    expect(names).toContain("CHOPZONE");
    expect(names).toContain("HVC2C");
    expect(names).toContain("VOLDELTA");
    expect(names).toContain("CVD");
    ensureCustomIndicators(register);
    expect(names.length).toBe(first);
  });
});
