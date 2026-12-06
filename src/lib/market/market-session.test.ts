import { describe, expect, it } from "vitest";
import { getVenueSessionStatus } from "@/lib/market/session";

function atEt(ymd: string, hm: string): Date {
  const month = Number(ymd.slice(5, 7));
  const offset = month >= 3 && month <= 11 ? "-04:00" : "-05:00";
  return new Date(`${ymd}T${hm}:00${offset}`);
}

describe("getVenueSessionStatus", () => {
  it("classifies US Independence Day observance as an early close", () => {
    expect(getVenueSessionStatus("stock", atEt("2026-07-03", "12:00"))).toEqual({
      kind: "early_close",
      closeMinutes: 13 * 60,
    });
  });

  it("classifies US Christmas as a holiday", () => {
    expect(getVenueSessionStatus("stock", atEt("2026-12-25", "12:00"))).toEqual({
      kind: "closed",
      reason: "holiday",
    });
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
    expect(getVenueSessionStatus("crypto", new Date("2026-12-25T12:00:00Z"))).toEqual({
      kind: "open",
      phase: "regular",
    });
  });
});
