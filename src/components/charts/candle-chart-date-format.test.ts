import { describe, expect, it } from "vitest";
import {
  createChartFormatDate,
  dateTemplateForPeriod,
} from "@/components/charts/candle-chart-date-format";
import { periodFromResolution } from "@/components/charts/candle-chart-styles";

function etFormat() {
  return new Intl.DateTimeFormat("en", {
    timeZone: "America/New_York",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

describe("createChartFormatDate", () => {
  it("uses chart dateTimeFormat timezone for HH:mm (not browser local getters)", () => {
    // 2024-01-02 14:30:00 UTC
    const ts = Date.UTC(2024, 0, 2, 14, 30, 0);
    const format = createChartFormatDate("zh-CN");
    // 14:30 UTC → 09:30 ET (EST)
    expect(
      format({
        dateTimeFormat: etFormat(),
        timestamp: ts,
        template: "HH:mm",
        type: "xAxis",
      }),
    ).toBe("09:30");
  });

  it("day period forces calendar date when klinecharts passes HH:mm (venue midnight)", () => {
    // 2026-07-30 00:00 EDT
    const ts = Date.parse("2026-07-30T04:00:00.000Z");
    const format = createChartFormatDate(
      "zh-CN",
      () => periodFromResolution("D").type,
    );
    expect(
      format({
        dateTimeFormat: etFormat(),
        timestamp: ts,
        template: "HH:mm",
        type: "xAxis",
      }),
    ).toBe("2026-07-30");
    expect(
      format({
        dateTimeFormat: etFormat(),
        timestamp: ts,
        template: "YYYY-MM-DD HH:mm",
        type: "tooltip",
      }),
    ).toBe("2026-07-30");
  });

  it("minute period keeps HH:mm on xAxis", () => {
    const ts = Date.parse("2026-07-30T04:00:00.000Z");
    const format = createChartFormatDate(
      "zh-CN",
      () => periodFromResolution("1").type,
    );
    expect(
      format({
        dateTimeFormat: etFormat(),
        timestamp: ts,
        template: "HH:mm",
        type: "xAxis",
      }),
    ).toBe("00:00");
  });
});

describe("periodFromResolution + dateTemplateForPeriod", () => {
  it("maps D to day date templates", () => {
    expect(periodFromResolution("D")).toEqual({ type: "day", span: 1 });
    expect(dateTemplateForPeriod("day", "xAxis")).toBe("YYYY-MM-DD");
    expect(dateTemplateForPeriod("day", "tooltip")).toBe("YYYY-MM-DD");
  });
});
