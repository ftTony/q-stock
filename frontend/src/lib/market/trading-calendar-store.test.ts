import { beforeEach, describe, expect, it } from "vitest";
import {
  clearTradingCalendarStore,
  injectTradingCalendarWindow,
  lookupTradeDay,
  type TradeDayInfo,
} from "@/lib/market/trading-calendar-store";

function day(
  time: string,
  tradeDateType: TradeDayInfo["tradeDateType"] = "WHOLE",
  tradeSecond = 23400,
): TradeDayInfo {
  return { time, tradeDateType, tradeSecond };
}

describe("trading-calendar-store", () => {
  beforeEach(() => {
    clearTradingCalendarStore();
  });

  it("returns unknown when the market window is not covered", () => {
    expect(lookupTradeDay("US", "2026-12-25")).toEqual({ status: "unknown" });
  });

  it("returns holiday when covered but the date is absent", () => {
    injectTradingCalendarWindow("US", "2026-12-24", "2026-12-26", [
      day("2026-12-24"),
      day("2026-12-26"),
    ]);
    expect(lookupTradeDay("US", "2026-12-25")).toEqual({ status: "holiday" });
  });

  it("returns trading info for a listed day", () => {
    const info = day("2026-12-24", "MORNING", 9000);
    injectTradingCalendarWindow("HK", "2026-12-24", "2026-12-24", [info]);
    expect(lookupTradeDay("HK", "2026-12-24")).toEqual({
      status: "trading",
      info,
    });
  });

  it("merges overlapping windows and expands coverage", () => {
    injectTradingCalendarWindow("US", "2026-12-01", "2026-12-10", [
      day("2026-12-01"),
    ]);
    injectTradingCalendarWindow("US", "2026-12-08", "2026-12-20", [
      day("2026-12-15"),
    ]);
    expect(lookupTradeDay("US", "2026-12-05")).toEqual({ status: "holiday" });
    expect(lookupTradeDay("US", "2026-12-15").status).toBe("trading");
    expect(lookupTradeDay("US", "2026-12-25")).toEqual({ status: "unknown" });
  });
});
