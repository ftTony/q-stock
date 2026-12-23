import { describe, expect, it } from "vitest";
import { CHART_TYPE_OPTIONS } from "@/components/charts/candle-chart-type-options";
import { isChartCandleType } from "@/components/charts/candle-chart-settings";
import {
  buildAreaCandleStyle,
  toKlineCandleType,
} from "@/components/charts/candle-chart-styles";

describe("toKlineCandleType", () => {
  it("maps line variants to area engine", () => {
    expect(toKlineCandleType("line")).toBe("area");
    expect(toKlineCandleType("line_markers")).toBe("area");
    expect(toKlineCandleType("area")).toBe("area");
    expect(toKlineCandleType("baseline")).toBe("area");
  });

  it("maps bar / candle variants", () => {
    expect(toKlineCandleType("ohlc")).toBe("ohlc");
    expect(toKlineCandleType("high_low")).toBe("candle_solid");
    expect(toKlineCandleType("column")).toBe("candle_solid");
    expect(toKlineCandleType("candle")).toBe("candle_solid");
    expect(toKlineCandleType("candle_stroke")).toBe("candle_up_stroke");
    expect(toKlineCandleType("heikin")).toBe("candle_solid");
  });
});

describe("buildAreaCandleStyle", () => {
  it("resets amber when leaving baseline for line/area", () => {
    expect(buildAreaCandleStyle("baseline").lineColor).toBe("#e3a008");
    expect(buildAreaCandleStyle("line").lineColor).toBe("#1677FF");
    expect(buildAreaCandleStyle("area").lineColor).toBe("#1677FF");
    expect(buildAreaCandleStyle("line").backgroundColor).toBe(
      "rgba(0,0,0,0)",
    );
    expect(buildAreaCandleStyle("area").backgroundColor).toEqual([
      { offset: 0, color: "rgba(22,119,255,0.01)" },
      { offset: 1, color: "rgba(22,119,255,0.2)" },
    ]);
  });

  it("toggles markers explicitly so show does not stick", () => {
    expect(buildAreaCandleStyle("line_markers").point.show).toBe(true);
    expect(buildAreaCandleStyle("line").point.show).toBe(false);
    expect(buildAreaCandleStyle("area", { live: false }).point.show).toBe(
      false,
    );
  });
});

describe("chart type catalog", () => {
  it("lists ten product types and accepts each", () => {
    expect(CHART_TYPE_OPTIONS).toHaveLength(10);
    for (const type of CHART_TYPE_OPTIONS) {
      expect(isChartCandleType(type)).toBe(true);
    }
  });

  it("rejects unknown types", () => {
    expect(isChartCandleType("renko")).toBe(false);
    expect(isChartCandleType("footprint")).toBe(false);
  });
});
