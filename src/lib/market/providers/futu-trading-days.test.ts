import { beforeEach, describe, expect, it, vi } from "vitest";

const futuRequest = vi.fn();
const isFutuConfigured = vi.fn(() => true);

vi.mock("@/lib/market/providers/futu-http", () => ({
  futuRequest: (...args: unknown[]) => futuRequest(...args),
  isFutuConfigured: () => isFutuConfigured(),
}));

vi.mock("@/lib/cache", () => ({
  cachedFetch: async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) =>
    fetcher(),
}));

import {
  clearTradingCalendarStore,
  lookupTradeDay,
} from "@/lib/market/trading-calendar-store";
import {
  ensureTradingCalendarWarm,
  parseFutuTradingDaysPayload,
} from "@/lib/market/providers/futu-trading-days";

describe("parseFutuTradingDaysPayload", () => {
  it("maps WHOLE / MORNING rows and drops invalid entries", () => {
    const days = parseFutuTradingDaysPayload({
      trading_days: [
        { time: "2026-12-24", trade_date_type: "MORNING", trade_second: 9000 },
        { time: "2026-12-26", trade_date_type: "WHOLE", trade_second: 23400 },
        { time: "bad", trade_date_type: "WHOLE", trade_second: 1 },
        { time: "2026-12-27", trade_date_type: "NOPE", trade_second: 100 },
      ],
    });
    expect(days).toEqual([
      {
        time: "2026-12-24",
        tradeDateType: "MORNING",
        tradeSecond: 9000,
      },
      {
        time: "2026-12-26",
        tradeDateType: "WHOLE",
        tradeSecond: 23400,
      },
    ]);
  });
});

describe("ensureTradingCalendarWarm", () => {
  beforeEach(() => {
    clearTradingCalendarStore();
    futuRequest.mockReset();
    isFutuConfigured.mockReturnValue(true);
  });

  it("no-ops when Futu is not configured", async () => {
    isFutuConfigured.mockReturnValue(false);
    await ensureTradingCalendarWarm(["US"], "2026-12-01", "2026-12-31");
    expect(futuRequest).not.toHaveBeenCalled();
  });

  it("fetches and injects trading days for a market", async () => {
    futuRequest.mockResolvedValue({
      data: {
        trading_days: [
          {
            time: "2026-12-24",
            trade_date_type: "WHOLE",
            trade_second: 23400,
          },
        ],
      },
    });
    await ensureTradingCalendarWarm(["US"], "2026-12-24", "2026-12-26");
    expect(futuRequest).toHaveBeenCalledWith(
      "GET",
      "/api/v1.0/quote/trading-days",
      expect.objectContaining({
        query: {
          market: "US",
          start: "2026-12-24",
          end: "2026-12-26",
        },
      }),
    );
    expect(lookupTradeDay("US", "2026-12-24").status).toBe("trading");
    expect(lookupTradeDay("US", "2026-12-25")).toEqual({ status: "holiday" });
  });

  it("does not cover the window when Futu returns an empty list", async () => {
    futuRequest.mockResolvedValue({ data: { trading_days: [] } });
    await ensureTradingCalendarWarm(["US"], "2026-12-24", "2026-12-26");
    expect(lookupTradeDay("US", "2026-12-25")).toEqual({ status: "unknown" });
  });

  it("skips network when the window is already covered", async () => {
    futuRequest.mockResolvedValue({
      data: {
        trading_days: [
          {
            time: "2026-12-24",
            trade_date_type: "WHOLE",
            trade_second: 23400,
          },
        ],
      },
    });
    await ensureTradingCalendarWarm(["US"], "2026-12-24", "2026-12-26");
    futuRequest.mockClear();
    await ensureTradingCalendarWarm(["US"], "2026-12-24", "2026-12-26");
    expect(futuRequest).not.toHaveBeenCalled();
  });
});
