import { describe, expect, it } from "vitest";
import {
  dayPnl,
  prevUtcDay,
  sumPnlInRange,
  utcDayString,
  isoWeekRangeContaining,
  yearRange,
} from "@/lib/trading/equity-calendar-math";

describe("prevUtcDay", () => {
  it("steps back one UTC day", () => {
    expect(prevUtcDay("2026-11-30")).toBe("2026-11-29");
  });
});

describe("dayPnl", () => {
  it("diffs vs previous snapshot day", () => {
    const pnl = dayPnl([
      { asOfDate: "2026-11-28", equity: 100 },
      { asOfDate: "2026-11-29", equity: 110 },
      { asOfDate: "2026-11-30", equity: 105 },
    ]);
    expect(pnl.get("2026-11-28")).toBeNull();
    expect(pnl.get("2026-11-29")).toBe(10);
    expect(pnl.get("2026-11-30")).toBe(-5);
    expect(sumPnlInRange(pnl, "2026-11-29", "2026-11-30")).toBe(5);
  });
});

describe("utcDayString", () => {
  it("formats UTC calendar day", () => {
    expect(utcDayString(new Date("2026-11-30T12:00:00.000Z"))).toBe(
      "2026-11-30",
    );
  });
});

describe("ranges", () => {
  it("iso week and year bounds", () => {
    const w = isoWeekRangeContaining("2026-11-30");
    expect(w.start <= "2026-11-30").toBe(true);
    expect(w.end >= "2026-11-30").toBe(true);
    const y = yearRange(2026);
    expect(y).toEqual({ start: "2026-01-01", end: "2026-12-31" });
  });
});
