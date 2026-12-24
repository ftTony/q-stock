import { beforeEach, describe, expect, it } from "vitest";
import { getVenueSessionStatus, isAssetSessionOpen } from "@/lib/market/session";
import {
  clearTradingCalendarStore,
  injectTradingCalendarWindow,
} from "@/lib/market/trading-calendar-store";

function atEt(ymd: string, hm: string): Date {
  const month = Number(ymd.slice(5, 7));
  const offset = month >= 3 && month <= 11 ? "-04:00" : "-05:00";
  return new Date(`${ymd}T${hm}:00${offset}`);
}

describe("getVenueSessionStatus", () => {
  beforeEach(() => {
    clearTradingCalendarStore();
  });

  it("falls back to clock-only when the calendar is not warmed", () => {
    expect(
      getVenueSessionStatus("stock", atEt("2026-12-25", "12:00")).kind,
    ).not.toBe("holiday");
  });

  it("keeps weekend reason when a covered Sunday is absent from trading days", () => {
    injectTradingCalendarWindow("US", "2026-12-05", "2026-12-07", [
      {
        time: "2026-12-07",
        tradeDateType: "WHOLE",
        tradeSecond: 23400,
      },
    ]);
    // Sunday Dec 6 ET
    expect(getVenueSessionStatus("stock", atEt("2026-12-06", "12:00"))).toEqual(
      {
        kind: "closed",
        reason: "weekend",
      },
    );
  });

  it("marks US Christmas as holiday when the calendar covers the day", () => {
    injectTradingCalendarWindow("US", "2026-12-24", "2026-12-26", [
      {
        time: "2026-12-24",
        tradeDateType: "WHOLE",
        tradeSecond: 23400,
      },
      {
        time: "2026-12-26",
        tradeDateType: "WHOLE",
        tradeSecond: 23400,
      },
    ]);
    expect(getVenueSessionStatus("stock", atEt("2026-12-25", "12:00"))).toEqual(
      {
        kind: "closed",
        reason: "holiday",
      },
    );
    expect(isAssetSessionOpen("stock", atEt("2026-12-25", "12:00"))).toBe(
      false,
    );
  });

  it("marks HK Christmas Eve afternoon as early_close on MORNING days", () => {
    injectTradingCalendarWindow("HK", "2026-12-24", "2026-12-24", [
      {
        time: "2026-12-24",
        tradeDateType: "MORNING",
        tradeSecond: 9000,
      },
    ]);
    const afternoon = new Date("2026-12-24T14:00:00+08:00");
    expect(getVenueSessionStatus("hk", afternoon)).toEqual({
      kind: "early_close",
      closeMinutes: 12 * 60,
    });
    expect(isAssetSessionOpen("hk", afternoon)).toBe(false);
  });

  it("classifies HK lunch as closed", () => {
    const now = new Date("2026-07-06T12:30:00+08:00");
    expect(getVenueSessionStatus("hk", now)).toEqual({
      kind: "closed",
      reason: "lunch",
    });
  });

  it("classifies CN lunch as closed", () => {
    const now = new Date("2026-07-06T11:30:00+08:00");
    expect(getVenueSessionStatus("cn", now)).toEqual({
      kind: "closed",
      reason: "lunch",
    });
  });

  it("keeps crypto open", () => {
    expect(
      getVenueSessionStatus("crypto", new Date("2026-12-25T12:00:00Z")),
    ).toEqual({
      kind: "open",
      phase: "regular",
    });
  });
});
