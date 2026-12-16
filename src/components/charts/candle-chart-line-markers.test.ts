import { describe, expect, it, vi } from "vitest";
import {
  LINE_MARKERS_BORDER,
  LINE_MARKERS_COLOR,
  LINE_MARKERS_INDICATOR,
  LINE_MARKERS_INDICATOR_ID,
  ensureLineMarkersIndicator,
  lineMarkerRadius,
  resetLineMarkersIndicatorForTests,
  syncChartLineMarkers,
} from "@/components/charts/candle-chart-line-markers";

describe("lineMarkerRadius", () => {
  it("keeps a readable disc when zoomed out", () => {
    expect(lineMarkerRadius(0.5)).toBe(2.75);
    expect(lineMarkerRadius(1)).toBe(2.75);
  });

  it("grows with bar gap then caps", () => {
    expect(lineMarkerRadius(3)).toBeGreaterThanOrEqual(2.5);
    expect(lineMarkerRadius(20)).toBe(4);
  });
});

describe("ensureLineMarkersIndicator", () => {
  it("registers once", () => {
    resetLineMarkersIndicatorForTests();
    const register = vi.fn();
    ensureLineMarkersIndicator(register);
    ensureLineMarkersIndicator(register);
    expect(register).toHaveBeenCalledOnce();
    expect(register.mock.calls[0]![0].name).toBe(LINE_MARKERS_INDICATOR);
  });

  it("maps each bar close to mark", () => {
    resetLineMarkersIndicatorForTests();
    const register = vi.fn();
    ensureLineMarkersIndicator(register);
    const calc = register.mock.calls[0]![0].calc as (
      data: Array<{ close?: number }>,
    ) => Array<{ mark?: number }>;
    expect(calc([{ close: 10 }, { close: NaN }, {}])).toEqual([
      { mark: 10 },
      {},
      {},
    ]);
  });
});

describe("syncChartLineMarkers", () => {
  it("creates stacked indicator when enabled", () => {
    const createIndicator = vi.fn(() => LINE_MARKERS_INDICATOR_ID);
    const removeIndicator = vi.fn(() => true);
    const getIndicators = vi.fn(() => []);
    syncChartLineMarkers(
      { createIndicator, removeIndicator, getIndicators },
      true,
    );
    expect(createIndicator).toHaveBeenCalledWith(
      expect.objectContaining({
        name: LINE_MARKERS_INDICATOR,
        id: LINE_MARKERS_INDICATOR_ID,
        paneId: "candle_pane",
        styles: expect.objectContaining({
          circles: [
            expect.objectContaining({ noChangeColor: LINE_MARKERS_COLOR }),
          ],
        }),
      }),
      true,
    );
  });

  it("recreates when already present so styles stay current", () => {
    const createIndicator = vi.fn(() => LINE_MARKERS_INDICATOR_ID);
    const removeIndicator = vi.fn(() => true);
    const getIndicators = vi.fn(() => [{ id: LINE_MARKERS_INDICATOR_ID }]);
    syncChartLineMarkers(
      { createIndicator, removeIndicator, getIndicators },
      true,
    );
    expect(removeIndicator).toHaveBeenCalled();
    expect(createIndicator).toHaveBeenCalledOnce();
  });

  it("removes when disabled", () => {
    const createIndicator = vi.fn();
    const removeIndicator = vi.fn(() => true);
    const getIndicators = vi.fn(() => [{ id: LINE_MARKERS_INDICATOR_ID }]);
    syncChartLineMarkers(
      { createIndicator, removeIndicator, getIndicators },
      false,
    );
    expect(removeIndicator).toHaveBeenCalled();
    expect(createIndicator).not.toHaveBeenCalled();
  });

  it("passes white border in create styles", () => {
    const createIndicator = vi.fn(() => LINE_MARKERS_INDICATOR_ID);
    syncChartLineMarkers(
      {
        createIndicator,
        removeIndicator: vi.fn(() => true),
        getIndicators: vi.fn(() => []),
      },
      true,
    );
    expect(createIndicator).toHaveBeenCalledWith(
      expect.objectContaining({
        styles: expect.objectContaining({
          circles: [
            expect.objectContaining({ borderColor: LINE_MARKERS_BORDER }),
          ],
        }),
      }),
      true,
    );
  });
});
