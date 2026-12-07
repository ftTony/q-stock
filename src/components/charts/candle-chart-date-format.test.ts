import { describe, expect, it } from "vitest";
import { createChartFormatDate } from "@/components/charts/candle-chart-date-format";

describe("createChartFormatDate", () => {
  it("uses chart dateTimeFormat timezone for HH:mm (not browser local getters)", () => {
    // 2024-01-02 14:30:00 UTC
    const ts = Date.UTC(2024, 0, 2, 14, 30, 0);
    const et = new Intl.DateTimeFormat("en", {
      timeZone: "America/New_York",
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const format = createChartFormatDate("zh-CN");
    // 14:30 UTC → 09:30 ET (EST)
    expect(
      format({
        dateTimeFormat: et,
        timestamp: ts,
        template: "HH:mm",
        type: "xAxis",
      }),
    ).toBe("09:30");
  });
});
