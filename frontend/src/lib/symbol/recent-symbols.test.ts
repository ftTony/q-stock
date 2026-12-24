import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RECENT_SYMBOLS_CAP,
  RECENT_SYMBOLS_KEY,
  dismissOtherRecentSymbols,
  dismissRecentSymbol,
  listRecentSymbols,
  moveRecentSymbol,
  adjacentRecentSymbol,
  pushRecentSymbol,
  recentIdentityKey,
  recordRecentSymbol,
  removeRecentSymbol,
  renameRecentSymbol,
  resetRecentSymbolsMemoryForTests,
  subscribeRecentSymbols,
} from "@/lib/symbol/recent-symbols";

describe("recent-symbols pure helpers", () => {
  it("builds a stable identity key", () => {
    expect(recentIdentityKey({ symbol: "NVDA", assetType: "stock" })).toBe(
      "stock:NVDA",
    );
  });

  it("keeps existing identity in place without duplicating", () => {
    const next = pushRecentSymbol(
      [
        { symbol: "AAPL", assetType: "stock" },
        { symbol: "NVDA", assetType: "stock" },
      ],
      { symbol: "NVDA", assetType: "stock" },
    );
    expect(next).toEqual([
      { symbol: "AAPL", assetType: "stock" },
      { symbol: "NVDA", assetType: "stock" },
    ]);
  });

  it("appends new identities and drops oldest when over cap", () => {
    let list = [] as ReturnType<typeof pushRecentSymbol>;
    for (let i = 0; i < RECENT_SYMBOLS_CAP + 3; i++) {
      list = pushRecentSymbol(list, {
        symbol: `S${i}`,
        assetType: "stock",
      });
    }
    expect(list).toHaveLength(RECENT_SYMBOLS_CAP);
    expect(list[0]?.symbol).toBe("S3");
    expect(list.at(-1)?.symbol).toBe(`S${RECENT_SYMBOLS_CAP + 2}`);
  });

  it("cycles adjacent recent tabs", () => {
    const list = [
      { symbol: "AAPL", assetType: "stock" as const },
      { symbol: "NVDA", assetType: "stock" as const },
      { symbol: "BULL", assetType: "stock" as const },
    ];
    expect(
      adjacentRecentSymbol(list, { symbol: "NVDA", assetType: "stock" }, 1)
        ?.symbol,
    ).toBe("BULL");
    expect(
      adjacentRecentSymbol(list, { symbol: "AAPL", assetType: "stock" }, -1)
        ?.symbol,
    ).toBe("BULL");
    expect(
      adjacentRecentSymbol(
        [{ symbol: "AAPL", assetType: "stock" }],
        { symbol: "AAPL", assetType: "stock" },
        1,
      ),
    ).toBeNull();
  });

  it("removes by identity", () => {
    const next = removeRecentSymbol(
      [
        { symbol: "AAPL", assetType: "stock" },
        { symbol: "700", assetType: "hk" },
      ],
      { symbol: "AAPL", assetType: "stock" },
    );
    expect(next).toEqual([{ symbol: "700", assetType: "hk" }]);
  });

  it("preserves label when re-recording an existing identity", () => {
    const next = pushRecentSymbol(
      [
        { symbol: "AAPL", assetType: "stock" },
        { symbol: "NVDA", assetType: "stock", label: "英伟达" },
      ],
      { symbol: "NVDA", assetType: "stock" },
    );
    expect(next[1]).toEqual({
      symbol: "NVDA",
      assetType: "stock",
      label: "英伟达",
    });
  });
});

describe("recent-symbols persistence", () => {
  let storage: Map<string, string>;

  beforeEach(() => {
    storage = new Map();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
        clear: () => storage.clear(),
      },
    });
    storage.clear();
    resetRecentSymbolsMemoryForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("records and lists from localStorage in open order", () => {
    recordRecentSymbol({ symbol: "NVDA", assetType: "stock" });
    recordRecentSymbol({ symbol: "BTCUSDT", assetType: "crypto" });
    expect(listRecentSymbols()).toEqual([
      { symbol: "NVDA", assetType: "stock" },
      { symbol: "BTCUSDT", assetType: "crypto" },
    ]);
    expect(JSON.parse(storage.get(RECENT_SYMBOLS_KEY) ?? "[]")).toHaveLength(2);
  });

  it("does not notify or reorder when recording an already-open identity", () => {
    recordRecentSymbol({ symbol: "NVDA", assetType: "stock" });
    recordRecentSymbol({ symbol: "AAPL", assetType: "stock" });
    const seen: number[] = [];
    const unsub = subscribeRecentSymbols(() => {
      seen.push(1);
    });
    recordRecentSymbol({ symbol: "NVDA", assetType: "stock" });
    unsub();
    expect(seen).toEqual([]);
    expect(listRecentSymbols().map((r) => r.symbol)).toEqual(["NVDA", "AAPL"]);
  });

  it("notifies on dismiss", () => {
    recordRecentSymbol({ symbol: "NVDA", assetType: "stock" });
    let ticks = 0;
    const unsub = subscribeRecentSymbols(() => {
      ticks += 1;
    });
    dismissRecentSymbol({ symbol: "NVDA", assetType: "stock" });
    unsub();
    expect(ticks).toBe(1);
    expect(listRecentSymbols()).toEqual([]);
  });

  it("renames, moves, and dismisses others", () => {
    recordRecentSymbol({ symbol: "AAPL", assetType: "stock" });
    recordRecentSymbol({ symbol: "NVDA", assetType: "stock" });
    recordRecentSymbol({ symbol: "MSFT", assetType: "stock" });
    // open order: AAPL, NVDA, MSFT
    renameRecentSymbol(
      { symbol: "NVDA", assetType: "stock" },
      "  英伟达  ",
    );
    expect(listRecentSymbols()[1]?.label).toBe("英伟达");

    moveRecentSymbol({ symbol: "NVDA", assetType: "stock" }, -1);
    expect(listRecentSymbols().map((r) => r.symbol)).toEqual([
      "NVDA",
      "AAPL",
      "MSFT",
    ]);

    moveRecentSymbol({ symbol: "NVDA", assetType: "stock" }, -1);
    expect(listRecentSymbols().map((r) => r.symbol)).toEqual([
      "NVDA",
      "AAPL",
      "MSFT",
    ]);

    dismissOtherRecentSymbols({ symbol: "NVDA", assetType: "stock" });
    expect(listRecentSymbols()).toEqual([
      { symbol: "NVDA", assetType: "stock", label: "英伟达" },
    ]);
  });
});
