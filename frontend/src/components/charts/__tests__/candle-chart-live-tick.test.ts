import { describe, expect, it } from "vitest";
import {
  liveBarHistoryGap,
  liveBarSessionBreak,
  quoteToLiveBar,
  tickSessionVisible,
  type LastBar,
} from "@/components/charts/candle-chart-live-tick";
import type { AssetType, CandleResolution, Quote } from "@/lib/types";

const BASE_TS = Math.floor(new Date("2026-12-04T14:30:00Z").getTime() / 1000);

function quote(patch: Partial<Quote> = {}): Quote {
  return {
    symbol: "NVDA",
    assetType: "stock",
    price: 141.225,
    change: -9.345,
    percentChange: -6.21,
    high: 150.74,
    low: 140.5,
    open: 150.5,
    previousClose: 150.57,
    timestamp: BASE_TS,
    volume: 1_000,
    ...patch,
  };
}

const lastBar: LastBar = {
  timestamp: BASE_TS * 1000,
  open: 150.5,
  high: 150.74,
  low: 141,
  close: 141.1,
  volume: 500,
};

function source(
  resolution: CandleResolution = "1",
  assetType: AssetType = "stock",
  includeExtendedHours = true,
) {
  return { resolution, assetType, includeExtendedHours };
}

describe("quoteToLiveBar", () => {
  it("updates the existing bar with the newest tick price", () => {
    const update = quoteToLiveBar(quote({ price: 141.225 }), source(), lastBar, 900);
    expect(update).not.toBeNull();
    expect(update!.bar.timestamp).toBe(BASE_TS * 1000);
    expect(update!.bar.close).toBe(141.225);
    expect(update!.bar.high).toBe(150.74);
    expect(update!.bar.low).toBe(141);
    // cumulative volume 1000 vs previous 900 → per-bar delta 100
    expect(update!.bar.volume).toBe(600);
    expect(update!.nextVolume).toBe(1000);
  });

  it("appends a new bar when the tick crosses into a new minute", () => {
    const update = quoteToLiveBar(
      quote({ price: 141.5, timestamp: BASE_TS + 60, volume: 1200 }),
      source(),
      lastBar,
      900,
    );
    expect(update).not.toBeNull();
    expect(update!.bar.timestamp).toBe((BASE_TS + 60) * 1000);
    expect(update!.bar.open).toBe(141.5);
    expect(update!.bar.high).toBe(141.5);
    expect(update!.bar.low).toBe(141.5);
    expect(update!.bar.volume).toBe(300);
  });

  it("does not inflate volume on the first tick (baseline only)", () => {
    const update = quoteToLiveBar(quote(), source(), lastBar, null);
    expect(update!.bar.volume).toBe(500);
    expect(update!.nextVolume).toBe(1000);
  });

  it("ignores stale ticks", () => {
    const update = quoteToLiveBar(
      quote({ timestamp: BASE_TS - 120 }),
      source(),
      lastBar,
      900,
    );
    expect(update).toBeNull();
  });

  it("ignores daily and higher resolutions", () => {
    expect(quoteToLiveBar(quote(), source("D"), lastBar, 900)).toBeNull();
  });

  it("rounds tick timestamps down to the 5-minute bucket", () => {
    const ts = BASE_TS + 180;
    const update = quoteToLiveBar(
      quote({ timestamp: ts, volume: 1100 }),
      source("5"),
      { ...lastBar, timestamp: Math.floor(BASE_TS / 300) * 300 * 1000 },
      900,
    );
    expect(update!.bar.timestamp).toBe(Math.floor(ts / 300) * 300 * 1000);
  });

  it("does not invent a new bar across a weekend/session break", () => {
    // Fri last bar → Mon morning tick (~66h later)
    const friClose = Math.floor(
      new Date("2026-12-04T07:59:00Z").getTime() / 1000,
    );
    const monOpen = Math.floor(
      new Date("2026-12-07T03:19:00Z").getTime() / 1000,
    );
    const update = quoteToLiveBar(
      quote({ price: 341, timestamp: monOpen, volume: 2_000 }),
      source("1", "hk"),
      {
        timestamp: friClose * 1000,
        open: 340,
        high: 340.5,
        low: 339,
        close: 340.2,
        volume: 800,
      },
      1_000,
    );
    expect(update).toBeNull();
  });

  it("still appends across a short lunch gap under 2 hours", () => {
    const beforeLunch = Math.floor(
      new Date("2026-12-07T03:59:00Z").getTime() / 1000,
    );
    const afterLunch = beforeLunch + 65 * 60;
    const update = quoteToLiveBar(
      quote({ price: 342, timestamp: afterLunch, volume: 1_500 }),
      source("1", "hk"),
      {
        timestamp: beforeLunch * 1000,
        open: 341,
        high: 341.5,
        low: 340.8,
        close: 341.2,
        volume: 400,
      },
      1_200,
    );
    expect(update).not.toBeNull();
    expect(update!.bar.timestamp).toBe(
      Math.floor(afterLunch / 60) * 60 * 1000,
    );
  });
});

describe("liveBarHistoryGap", () => {
  it("detects a multi-minute hole between REST last bar and the live tick", () => {
    expect(
      liveBarHistoryGap(lastBar, BASE_TS + 15 * 60, "1"),
    ).toBe(true);
  });

  it("is false for the next adjacent minute", () => {
    expect(liveBarHistoryGap(lastBar, BASE_TS + 60, "1")).toBe(false);
  });

  it("is true when there is no last bar yet", () => {
    expect(liveBarHistoryGap(null, BASE_TS, "1")).toBe(true);
  });
});

describe("liveBarSessionBreak", () => {
  it("flags a weekend-sized hole", () => {
    const fri = Math.floor(new Date("2026-12-04T07:59:00Z").getTime() / 1000);
    const mon = Math.floor(new Date("2026-12-07T03:19:00Z").getTime() / 1000);
    expect(
      liveBarSessionBreak(
        { ...lastBar, timestamp: fri * 1000 },
        mon,
        "1",
      ),
    ).toBe(true);
  });

  it("does not flag a 65-minute lunch gap", () => {
    expect(liveBarSessionBreak(lastBar, BASE_TS + 65 * 60, "1")).toBe(false);
  });
});

describe("tickSessionVisible", () => {
  it("allows all sessions on extended-hours charts", () => {
    // 2026-12-04 14:30 UTC = 09:30 ET (regular open boundary)
    expect(tickSessionVisible(BASE_TS, "stock", true)).toBe(true);
    // 04:30 UTC = 23:30 ET previous day (overnight)
    expect(tickSessionVisible(BASE_TS - 10 * 3600, "stock", true)).toBe(true);
  });

  it("filters extended-hours ticks from regular-only US charts", () => {
    // 14:00 UTC = 09:00 ET → pre market
    expect(tickSessionVisible(BASE_TS - 1800, "stock", false)).toBe(false);
    // 21:00 UTC = 16:00 ET (EST, December) → post market
    expect(tickSessionVisible(BASE_TS + 6.5 * 3600, "stock", false)).toBe(false);
  });

  it("never filters crypto or extended-hours-disabled non-US equities", () => {
    expect(tickSessionVisible(BASE_TS - 1800, "crypto", false)).toBe(true);
    expect(tickSessionVisible(BASE_TS - 1800, "hk", false)).toBe(true);
  });
});
