import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSymbolQuoteFeedStore } from "@/stores/symbol-quote-feed-store";

describe("symbol quote feed store", () => {
  beforeEach(() => {
    useSymbolQuoteFeedStore.getState().reset();
  });

  it("does not report live from a healthy socket without a valid quote", () => {
    useSymbolQuoteFeedStore.getState().setFromWs({
      enabled: true,
      connected: true,
      degraded: false,
      push: true,
    });
    expect(useSymbolQuoteFeedStore.getState().status).toBe("delayed");
  });

  it("reports live only while the last valid receipt is fresh", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    useSymbolQuoteFeedStore.getState().setFromWs({
      enabled: true,
      connected: true,
      degraded: false,
      push: true,
    });
    useSymbolQuoteFeedStore.getState().setValidQuote({
      timestamp: 1_700_000_000,
      receivedAt: 1_700_000_000_000,
      source: "ws",
    });
    expect(useSymbolQuoteFeedStore.getState().status).toBe("live");

    vi.mocked(Date.now).mockReturnValue(1_700_000_090_000);
    useSymbolQuoteFeedStore.getState().refreshFreshness();
    expect(useSymbolQuoteFeedStore.getState().status).toBe("delayed");
  });

  it("upgrades to offline when the browser is offline", () => {
    useSymbolQuoteFeedStore.getState().setValidQuote({
      timestamp: 1_700_000_000,
      receivedAt: 1_700_000_000_000,
      source: "rest",
    });
    useSymbolQuoteFeedStore.getState().setOffline(true);
    expect(useSymbolQuoteFeedStore.getState().status).toBe("offline");
  });
});
