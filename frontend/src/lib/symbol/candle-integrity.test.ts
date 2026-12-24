import { describe, expect, it } from "vitest";
import {
  findCandleConflicts,
  normalizeCandleTimestamp,
  sanitizeCandleSeries,
  filterIntradayBarsByVenue,
  utcDayKey,
} from "@/lib/symbol/candle-integrity";

describe("candle integrity", () => {
  it("normalizes millisecond timestamps and UTC daily keys", () => {
    expect(normalizeCandleTimestamp(1_700_000_000)).toBe(1_700_000_000);
    expect(normalizeCandleTimestamp(1_700_000_000_000)).toBe(1_700_000_000);
    expect(utcDayKey(1_700_000_000)).toBe("2023-11-14");
  });

  it("rejects invalid OHLC and negative volume, but keeps zero-volume bars", () => {
    const out = sanitizeCandleSeries([
      { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
      { time: 200, open: 0, high: 0, low: 0, close: 0, volume: 10 },
      { time: 300, open: 10, high: 11, low: 9, close: 10, volume: -1 },
      { time: 400, open: 10, high: 11, low: 9, close: 10, volume: 0 },
    ]);
    expect(out.map((b) => b.time)).toEqual([100, 400]);
  });

  it("does not fabricate missing candles", () => {
    const out = sanitizeCandleSeries([
      { time: 1_700_000_000, open: 10, high: 11, low: 9, close: 10, volume: 1 },
      { time: 1_700_086_400, open: 11, high: 12, low: 10, close: 11, volume: 1 },
      { time: 1_700_172_800, open: 12, high: 13, low: 11, close: 12, volume: 1 },
    ], { dailyGapPolicy: "leave_gap" });
    expect(out).toHaveLength(3);
    expect(out.map((b) => b.time)).toEqual([
      1_700_000_000,
      1_700_086_400,
      1_700_172_800,
    ]);
  });

  it("finds conflicting OHLC for the same timestamp", () => {
    const conflicts = findCandleConflicts(
      [{ time: 100, open: 10, high: 12, low: 9, close: 11, volume: 1 }],
      [{ time: 100, open: 11, high: 13, low: 10, close: 12, volume: 2 }],
    );
    expect(conflicts).toEqual([
      expect.objectContaining({ time: 100, previous: expect.any(Object), incoming: expect.any(Object) }),
    ]);
  });

  it("drops minute bars outside venue regular sessions", () => {
    const bars = [
      { time: Math.floor(new Date("2026-07-06T13:00:00Z").getTime() / 1000), open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: Math.floor(new Date("2026-07-07T14:00:00Z").getTime() / 1000), open: 1, high: 1, low: 1, close: 1, volume: 1 },
      { time: Math.floor(new Date("2026-07-07T23:00:00Z").getTime() / 1000), open: 1, high: 1, low: 1, close: 1, volume: 1 },
    ];
    expect(
      filterIntradayBarsByVenue(bars, "stock", false).map((b) => b.time),
    ).toEqual([bars[1]!.time]);
  });
});
