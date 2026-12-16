import { describe, expect, it, vi } from "vitest";
import {
  buildDatePriceRangeFigures,
  computeMeasureLabel,
  ensureMeasureOverlays,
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
    });
    expect(label?.text).toContain("+10.00");
    expect(label?.text).toContain("+10.00%");
    expect(label?.text).toContain("5d");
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

  it("emits rect plus high-contrast center label", () => {
    const figs = buildDatePriceRangeFigures({
      coordinates: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
      points: [{ value: 10, timestamp: 1 }, { value: 12, timestamp: 2 }],
    });
    expect(figs.some((f) => f.type === "rect")).toBe(true);
    const text = figs.find((f) => f.type === "text");
    expect(text).toBeTruthy();
    expect((text?.attrs as { text: string }).text).toContain("+2.00");
    const styles = text?.styles as {
      size: number;
      color: string;
      backgroundColor: string;
    };
    expect(styles.size).toBe(12);
    // Pill uses up/down fill; ink must not equal the dark glass we used to ship.
    expect(styles.backgroundColor).not.toBe("rgba(12,18,28,0.82)");
    expect(styles.color).not.toBe(styles.backgroundColor);
  });
});

describe("ensureMeasureOverlays", () => {
  it("registers datePriceRange once and ensures avwap", async () => {
    const registerOverlay = vi.fn();
    const avwap = await import("@/components/charts/drawing/chart-avwap-overlay");
    ensureMeasureOverlays(registerOverlay);
    ensureMeasureOverlays(registerOverlay);
    expect(registerOverlay).toHaveBeenCalledTimes(1);
    expect(registerOverlay.mock.calls[0]![0].name).toBe("datePriceRange");
    expect(avwap.ensureAvwapOverlay).toHaveBeenCalled();
  });
});
