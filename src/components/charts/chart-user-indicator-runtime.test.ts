import { describe, expect, it } from "vitest";
import {
  compileUserIndicatorSource,
  validateUserIndicatorSource,
} from "@/components/charts/chart-user-indicator-runtime";
import { DEFAULT_TS_TEMPLATE } from "@/components/charts/chart-user-indicator-types";

describe("compileUserIndicatorSource", () => {
  it("compiles default SMA template", () => {
    const compiled = compileUserIndicatorSource(DEFAULT_TS_TEMPLATE);
    expect(compiled.figures[0]?.key).toBe("sma");
    const bars = Array.from({ length: 25 }, (_, i) => ({
      open: i,
      high: i + 1,
      low: i - 1,
      close: i + 0.5,
      volume: 1,
    }));
    const out = compiled.calc(bars);
    expect(out).toHaveLength(25);
    expect(out[24]?.sma).toEqual(expect.any(Number));
  });

  it("rejects missing calc", () => {
    expect(() => compileUserIndicatorSource("const meta = {}")).toThrow(
      /Missing function calc/,
    );
  });

  it("exposes api helpers to calc", () => {
    const src = `
      export function calc(bars, api) {
        return api.lines(bars, { e: api.ema(api.close(bars), 5) });
      }
    `;
    const compiled = compileUserIndicatorSource(src);
    const bars = Array.from({ length: 10 }, (_, i) => ({
      open: i,
      high: i + 1,
      low: i - 1,
      close: i + 0.5,
    }));
    const out = compiled.calc(bars);
    expect(out[9]?.e).toEqual(expect.any(Number));
  });
});

describe("validateUserIndicatorSource", () => {
  it("ok for default template", () => {
    expect(validateUserIndicatorSource(DEFAULT_TS_TEMPLATE).ok).toBe(true);
  });

  it("fails on bad length", () => {
    const src = `export function calc(bars, api) { return []; }`;
    const r = validateUserIndicatorSource(src);
    expect(r.ok).toBe(false);
  });
});
