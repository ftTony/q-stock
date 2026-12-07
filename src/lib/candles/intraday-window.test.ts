import { describe, expect, it } from "vitest";
import { defaultIntradayFrom } from "@/lib/candles/intraday-window";

describe("defaultIntradayFrom", () => {
  it("1m lookback from Mon pre-open still includes Friday regular session", () => {
    // 2026-12-07 01:32:43 UTC ≈ Sun 20:32 ET (Mon session not open yet)
    const to = 1_796_607_163;
    const from = defaultIntradayFrom("1", to);
    // Friday 2026-12-04 regular open 09:30 ET = 14:30 UTC
    const friOpenUtc = Date.parse("2026-12-04T14:30:00.000Z") / 1000;
    expect(from).toBeLessThan(friOpenUtc);
  });

  it("T lookback spans at least ~4 calendar days", () => {
    const to = 1_796_607_163;
    expect(defaultIntradayFrom("T", to)).toBe(to - 4 * 24 * 3600);
  });
});
