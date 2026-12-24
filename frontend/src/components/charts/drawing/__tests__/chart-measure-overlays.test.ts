import { describe, expect, it, vi } from "vitest";
import {
  buildDatePriceRangeFigures,
  buildMeasureRulerFigures,
  computeMeasureLabel,
  computeMeasureRulerLabel,
  ensureMeasureOverlays,
  resolveMeasureTone,
} from "@/components/charts/drawing/chart-measure-overlays";

vi.mock("@/components/charts/drawing/chart-avwap-overlay", () => ({
  ensureAvwapOverlay: vi.fn(),
}));

describe("computeMeasureLabel", () => {
  it("formats price delta, pct, and day span", () => {
    const label = computeMeasureLabel(
      100,
      110,
      Date.UTC(2026, 0, 1),
      Date.UTC(2026, 0, 6),
    );
    expect(label).toMatchObject({
      up: true,
      priceDelta: 10,
      pct: 10,
      spanDays: 5,
      barCount: null,
    });
    expect(label?.text).toContain("+10.00");
    expect(label?.text).toContain("+10.00%");
    expect(label?.text).toContain("5d");
  });

  it("appends bar count when provided", () => {
    const label = computeMeasureLabel(100, 110, undefined, undefined, 12);
    expect(label?.barCount).toBe(12);
    expect(label?.text).toContain("12b");
  });

  it("marks down moves", () => {
    const label = computeMeasureLabel(100, 95);
    expect(label?.up).toBe(false);
    expect(label?.text.startsWith("-")).toBe(true);
  });
});

describe("buildDatePriceRangeFigures", () => {
  it("shows an anchor on the first click", () => {
    const figs = buildDatePriceRangeFigures({
      coordinates: [{ x: 10, y: 20 }],
      points: [{ value: 1 }],
    });
    expect(figs).toHaveLength(1);
    expect(figs[0]!.type).toBe("circle");
  });

  it("emits soft-fill rect, H/V crosshair arrows, and center label", () => {
    const candles = [
      { timestamp: 1 },
      { timestamp: 2 },
      { timestamp: 3 },
    ];
    const figs = buildDatePriceRangeFigures({
      coordinates: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
      points: [
        { value: 10, timestamp: 1 },
        { value: 12, timestamp: 3 },
      ],
      candles,
    });
    const rect = figs.find((f) => f.type === "rect");
    expect(rect).toBeTruthy();
    expect((rect?.styles as { style: string }).style).toBe("stroke_fill");
    const lines = figs.filter((f) => f.type === "line");
    const heads = figs.filter((f) => f.type === "polygon");
    // H + V shafts and arrowheads
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(heads.length).toBeGreaterThanOrEqual(2);
    const text = figs.find((f) => f.type === "text");
    expect(text).toBeTruthy();
    expect((text?.attrs as { text: string }).text).toContain("+2.00");
    expect((text?.attrs as { text: string }).text).toContain("3b");
    const styles = text?.styles as {
      size: number;
      color: string;
      backgroundColor: string;
    };
    expect(styles.size).toBe(12);
    expect(styles.backgroundColor).not.toBe("rgba(12,18,28,0.82)");
    expect(styles.color).not.toBe(styles.backgroundColor);
  });
});

describe("computeMeasureRulerLabel", () => {
  it("formats TradingView-style multiline summary", () => {
    const label = computeMeasureRulerLabel({
      priceA: 100,
      priceB: 89.21,
      timeAMs: Date.UTC(2026, 0, 1),
      timeBMs: Date.UTC(2026, 1, 5),
      barCount: 24,
      volumeSum: 1_030_000_000,
    });
    expect(label?.up).toBe(false);
    expect(label?.lines[0]).toContain("-10.79");
    expect(label?.lines[0]).toContain("-10.79%");
    expect(label?.lines[1]).toBe("24 bars, 35d");
    expect(label?.lines[2]).toBe("Vol 1.03B");
    expect(label?.text).toContain("\n");
  });
});

describe("resolveMeasureTone", () => {
  it("uses style-bar color when set, else theme direction", () => {
    expect(resolveMeasureTone(false, { line: { color: "#F23645" } })).toBe(
      "#F23645",
    );
    const auto = resolveMeasureTone(false, null);
    expect(auto).toMatch(/^#/);
  });
});

describe("buildMeasureRulerFigures", () => {
  it("emits filled box, direction arrow, and stacked badge lines", () => {
    const figs = buildMeasureRulerFigures({
      coordinates: [
        { x: 0, y: 10 },
        { x: 80, y: 40 },
      ],
      points: [
        { value: 10, timestamp: 100 },
        { value: 12, timestamp: 300 },
      ],
      candles: [
        { timestamp: 100, volume: 1000 },
        { timestamp: 200, volume: 2000 },
        { timestamp: 300, volume: 3000 },
      ],
    });
    const rect = figs.find((f) => f.type === "rect");
    expect(rect).toBeTruthy();
    expect((rect?.styles as { style?: string }).style).toBe("stroke_fill");
    expect(figs.some((f) => f.type === "line")).toBe(true);
    expect(figs.some((f) => f.type === "polygon")).toBe(true);
    const texts = figs.filter((f) => f.type === "text");
    expect(texts.length).toBeGreaterThanOrEqual(2);
    const joined = texts
      .map((f) => (f.attrs as { text: string }).text)
      .join(" | ");
    expect(joined).toContain("3 bars");
    expect(joined).toContain("Vol");
  });

  it("applies custom style-bar color to box and badge", () => {
    const figs = buildMeasureRulerFigures({
      coordinates: [
        { x: 0, y: 10 },
        { x: 80, y: 40 },
      ],
      points: [
        { value: 10, timestamp: 100 },
        { value: 9, timestamp: 200 },
      ],
      styles: { line: { color: "#F23645" } },
    });
    const rect = figs.find((f) => f.type === "rect");
    expect((rect?.styles as { borderColor: string }).borderColor).toBe(
      "#F23645",
    );
    const text = figs.find((f) => f.type === "text");
    const styles = text?.styles as { backgroundColor: string; color: string };
    expect(styles.color).toBe("#F23645");
    expect(styles.backgroundColor).not.toBe("#F23645");
    expect(styles.backgroundColor.startsWith("rgb(")).toBe(true);
  });
});

describe("ensureMeasureOverlays", () => {
  it("registers datePriceRange and measureRuler and ensures avwap", async () => {
    const registerOverlay = vi.fn();
    const avwap = await import(
      "@/components/charts/drawing/chart-avwap-overlay"
    );
    ensureMeasureOverlays(registerOverlay);
    ensureMeasureOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0].name as string);
    expect(names.filter((n) => n === "datePriceRange").length).toBeGreaterThan(
      0,
    );
    expect(names.filter((n) => n === "measureRuler").length).toBeGreaterThan(0);
    expect(avwap.ensureAvwapOverlay).toHaveBeenCalled();
  });
});
