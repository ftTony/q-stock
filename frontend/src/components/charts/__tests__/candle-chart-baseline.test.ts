import { describe, expect, it, vi } from "vitest";
import {
  resolveBaselineAnchor,
  resolveBaselinePrice,
  syncChartBaseline,
} from "@/components/charts/candle-chart-baseline";

describe("resolveBaselineAnchor", () => {
  it("uses first visible bar close", () => {
    const chart = {
      getDataList: () => [
        { close: 10, timestamp: 1 },
        { close: 20, timestamp: 2 },
        { close: 30, timestamp: 3 },
      ],
      getVisibleRange: () => ({ from: 1.2, to: 2.9 }),
      removeOverlay: vi.fn(),
      createOverlay: vi.fn(),
    };
    expect(resolveBaselineAnchor(chart)).toEqual({
      value: 20,
      timestamp: 2,
    });
  });

  it("falls back to parent bars when chart empty", () => {
    expect(
      resolveBaselineAnchor(
        {
          getDataList: () => [],
          removeOverlay: vi.fn(),
          createOverlay: vi.fn(),
        },
        [{ time: 1700000000, close: 42 }],
      ),
    ).toEqual({ value: 42, timestamp: 1700000000_000 });
  });

  it("returns null when empty", () => {
    expect(
      resolveBaselineAnchor({
        getDataList: () => [],
        removeOverlay: vi.fn(),
        createOverlay: vi.fn(),
      }),
    ).toBeNull();
  });
});

describe("resolveBaselinePrice", () => {
  it("unwraps anchor value", () => {
    expect(
      resolveBaselinePrice({
        getDataList: () => [{ close: 7 }],
        removeOverlay: vi.fn(),
        createOverlay: vi.fn(),
      }),
    ).toBe(7);
  });
});

describe("syncChartBaseline", () => {
  it("creates locked priceLine with label styles", () => {
    const removeOverlay = vi.fn();
    const createOverlay = vi.fn();
    syncChartBaseline(
      { removeOverlay, createOverlay },
      true,
      { value: 100.5, timestamp: 99 },
    );
    expect(removeOverlay).toHaveBeenCalledWith({
      groupId: "qstock-chart-baseline",
    });
    expect(createOverlay).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "priceLine",
        lock: true,
        points: [{ value: 100.5, timestamp: 99 }],
      }),
    );
  });

  it("accepts bare number anchors", () => {
    const createOverlay = vi.fn();
    syncChartBaseline(
      { removeOverlay: vi.fn(), createOverlay },
      true,
      12,
    );
    expect(createOverlay).toHaveBeenCalledWith(
      expect.objectContaining({
        points: [{ value: 12 }],
      }),
    );
  });

  it("only clears when disabled or price invalid", () => {
    const removeOverlay = vi.fn();
    const createOverlay = vi.fn();
    syncChartBaseline({ removeOverlay, createOverlay }, false, 10);
    syncChartBaseline({ removeOverlay, createOverlay }, true, null);
    expect(createOverlay).not.toHaveBeenCalled();
    expect(removeOverlay).toHaveBeenCalledTimes(2);
  });
});
