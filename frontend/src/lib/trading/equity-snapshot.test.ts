import { describe, expect, it } from "vitest";
import { needsTodayBackfill } from "@/lib/trading/equity-snapshot";

describe("needsTodayBackfill", () => {
  it("writes when no row for today", () => {
    expect(needsTodayBackfill(null, "2026-11-30")).toBe(true);
  });

  it("skips when today already stored", () => {
    expect(needsTodayBackfill("2026-11-30", "2026-11-30")).toBe(false);
  });
});
