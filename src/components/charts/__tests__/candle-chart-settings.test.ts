import { describe, expect, it } from "vitest";
import {
  axisChromeFromSettings,
  DEFAULT_CHART_UI_SETTINGS,
  readChartUiSettings,
  resolveYAxisSideScales,
} from "@/components/charts/candle-chart-settings";

describe("candle-chart-settings axis chrome", () => {
  it("defaults include drawing magnet / continuous off", () => {
    expect(DEFAULT_CHART_UI_SETTINGS.drawingMagnet).toBe(false);
    expect(DEFAULT_CHART_UI_SETTINGS.drawingContinuous).toBe(false);
    expect(DEFAULT_CHART_UI_SETTINGS.showWatermark).toBe(true);
  });

  it("defaults include axis / crosshair prefs", () => {
    expect(DEFAULT_CHART_UI_SETTINGS.yAxisReverse).toBe(false);
    expect(DEFAULT_CHART_UI_SETTINGS.yAxisLeftScale).toBe("off");
    expect(DEFAULT_CHART_UI_SETTINGS.yAxisRightScale).toBe("normal");
    expect(DEFAULT_CHART_UI_SETTINGS.showLastPriceLine).toBe(true);
    expect(DEFAULT_CHART_UI_SETTINGS.showLastPriceLabel).toBe(true);
    expect(DEFAULT_CHART_UI_SETTINGS.showYAxisTickLabels).toBe(true);
    expect(DEFAULT_CHART_UI_SETTINGS.yAxisBorderColor).toBe("");
    expect(DEFAULT_CHART_UI_SETTINGS.crosshairColor).toBe("");
    expect(DEFAULT_CHART_UI_SETTINGS.crosshairSize).toBe(1);
    expect(DEFAULT_CHART_UI_SETTINGS.crosshairStyle).toBe("solid");
    expect(DEFAULT_CHART_UI_SETTINGS.showIndicatorLastValue).toBe(true);
  });

  it("resolveYAxisSideScales migrates legacy scale+side", () => {
    expect(
      resolveYAxisSideScales({ yAxisScale: "percentage", yAxisSide: "both" }),
    ).toEqual({
      yAxisLeftScale: "percentage",
      yAxisRightScale: "percentage",
    });
    expect(
      resolveYAxisSideScales({
        yAxisLeftScale: "normal",
        yAxisRightScale: "percentage",
      }),
    ).toEqual({
      yAxisLeftScale: "normal",
      yAxisRightScale: "percentage",
    });
  });

  it("axisChromeFromSettings mirrors settings slice", () => {
    const chrome = axisChromeFromSettings({
      ...DEFAULT_CHART_UI_SETTINGS,
      yAxisReverse: true,
      crosshairStyle: "dashed",
      crosshairSize: 2,
      crosshairColor: "#2962FF",
    });
    expect(chrome.yAxisReverse).toBe(true);
    expect(chrome.crosshairStyle).toBe("dashed");
    expect(chrome.crosshairSize).toBe(2);
    expect(chrome.crosshairColor).toBe("#2962FF");
  });

  it("readChartUiSettings fills missing axis keys from defaults", () => {
    // No window.localStorage in node — returns full defaults.
    const prefs = readChartUiSettings();
    expect(prefs.showLastPriceLine).toBe(true);
    expect(prefs.crosshairStyle).toBe("solid");
  });
});
