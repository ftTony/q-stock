import { describe, expect, it } from "vitest";
import { getVenueSessionStatus } from "@/lib/market/session";

function atEt(ymd: string, hm: string): Date {
  const month = Number(ymd.slice(5, 7));
  const offset = month >= 3 && month <= 11 ? "-04:00" : "-05:00";
  return new Date(`${ymd}T${hm}:00${offset}`);
}

describe("getVenueSessionStatus", () => {
  it("does not invent a US holiday or early close from a static calendar", () => {
    expect(getVenueSessionStatus("stock", atEt("2026-12-25", "12:00")).kind).not.toBe("holiday");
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
