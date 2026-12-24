import { describe, expect, it, vi } from "vitest";
import {
  refetchActiveSymbolOnReconnect,
  resetReconnectRefetchForTest,
} from "@/lib/network/refetch-symbol-on-reconnect";

vi.mock("@/stores/symbol-workbench-store", () => ({
  useSymbolWorkbenchStore: {
    getState: () => ({
      identity: { symbol: "aapl", assetType: "stock" },
    }),
  },
}));

describe("refetchActiveSymbolOnReconnect", () => {
  it("only refetches active quote + candles for current identity", () => {
    resetReconnectRefetchForTest();
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const refetchQueries = vi.fn();
    const qc = { refetchQueries } as never;
    refetchActiveSymbolOnReconnect(qc);
    expect(refetchQueries).toHaveBeenCalledTimes(1);
    const arg = refetchQueries.mock.calls[0]![0] as {
      type: string;
      predicate: (q: { queryKey: unknown }) => boolean;
    };
    expect(arg.type).toBe("active");
    expect(
      arg.predicate({ queryKey: ["symbol", "quote", "stock", "AAPL"] }),
    ).toBe(true);
    expect(
      arg.predicate({ queryKey: ["symbol", "candles", "stock", "AAPL", "D"] }),
    ).toBe(true);
    expect(
      arg.predicate({ queryKey: ["symbol", "quote", "stock", "MSFT"] }),
    ).toBe(false);
    expect(
      arg.predicate({ queryKey: ["search", "listQuotes", "stock", "AAPL"] }),
    ).toBe(false);
  });

  it("coalesces reconnect refreshes within two seconds", () => {
    resetReconnectRefetchForTest();
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const refetchQueries = vi.fn();
    const qc = { refetchQueries } as never;
    refetchActiveSymbolOnReconnect(qc);
    refetchActiveSymbolOnReconnect(qc);
    expect(refetchQueries).toHaveBeenCalledTimes(1);
  });
});
