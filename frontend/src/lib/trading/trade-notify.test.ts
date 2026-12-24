import { describe, expect, it, vi } from "vitest";
import {
  TRADE_NOTIFY_LIST_CAP,
  recordTradeNotify,
  tradeNotifyCreateData,
} from "@/lib/trading/trade-notify";

vi.mock("@/lib/observability/report-error", () => ({
  reportError: vi.fn(),
}));

describe("tradeNotifyCreateData", () => {
  it("maps optional price and rejectReason to null", () => {
    expect(
      tradeNotifyCreateData({
        userId: "u1",
        orderId: "o1",
        kind: "placed",
        symbol: "AAPL",
        assetType: "stock",
        side: "buy",
        qty: 10,
      }),
    ).toEqual({
      userId: "u1",
      orderId: "o1",
      kind: "placed",
      symbol: "AAPL",
      assetType: "stock",
      side: "buy",
      qty: 10,
      price: null,
      rejectReason: null,
    });
  });

  it("keeps list cap small-host friendly", () => {
    expect(TRADE_NOTIFY_LIST_CAP).toBe(20);
  });
});

describe("recordTradeNotify", () => {
  it("swallows create errors", async () => {
    const client = {
      tradeNotify: {
        create: vi.fn().mockRejectedValue(new Error("db down")),
      },
    };
    await expect(
      recordTradeNotify(client, {
        userId: "u1",
        orderId: "o1",
        kind: "filled",
        symbol: "AAPL",
        assetType: "stock",
        side: "buy",
        qty: 1,
        price: 100,
      }),
    ).resolves.toBeUndefined();
    expect(client.tradeNotify.create).toHaveBeenCalled();
  });
});
