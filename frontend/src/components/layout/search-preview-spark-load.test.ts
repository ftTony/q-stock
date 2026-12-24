import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OhlcvBar } from "@/lib/types";
import {
  SEARCH_PREVIEW_MAX_BARS,
  closesFromBars,
  loadSearchPreviewCloses,
  resetSearchPreviewInflightForTests,
  searchPreviewCandleParts,
  type SearchSparkLoadDeps,
} from "@/components/layout/search-preview-spark-load";
import {
  peekCandleCache,
  writeCandleCache,
} from "@/lib/symbol/candle-local-cache";

function bar(close: number, t = 1): OhlcvBar {
  return { time: t, open: close, high: close, low: close, close, volume: 1 };
}

function deps(partial: Partial<SearchSparkLoadDeps>): SearchSparkLoadDeps {
  return {
    peek: () => null,
    write: async () => undefined,
    fetchBars: async () => [],
    now: () => 1_700_000_000_000,
    fetchTimeoutMs: 5_000,
    ...partial,
  };
}

beforeEach(() => {
  resetSearchPreviewInflightForTests();
});

describe("closesFromBars", () => {
  it("keeps the last N finite closes", () => {
    const bars = Array.from({ length: 60 }, (_, i) => bar(i + 1, i));
    const closes = closesFromBars(bars);
    expect(closes).toHaveLength(SEARCH_PREVIEW_MAX_BARS);
    expect(closes.at(-1)).toBe(60);
  });
});

describe("loadSearchPreviewCloses", () => {
  it("uses peek without network", async () => {
    const fetchBars = vi.fn(async () => [bar(9)]);
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "NVDA" },
      deps({ peek: () => [bar(1), bar(2)], fetchBars }),
    );
    expect(result).toEqual({ closes: [1, 2], fromNetwork: false });
    expect(fetchBars).not.toHaveBeenCalled();
  });

  it("races 5m and daily on cold miss", async () => {
    const fetchBars = vi.fn(async (url: string) => {
      if (url.includes("resolution=D")) return [bar(7), bar(8)];
      await new Promise((r) => setTimeout(r, 30));
      return [bar(1), bar(2)];
    });
    const write = vi.fn(async () => undefined);
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "NVDA" },
      deps({ fetchBars, write }),
    );
    expect(result).toEqual({ closes: [7, 8], fromNetwork: true });
    expect(fetchBars).toHaveBeenCalledWith(
      expect.stringContaining("resolution=D"),
      undefined,
    );
    expect(fetchBars).toHaveBeenCalledWith(
      expect.stringContaining("resolution=5"),
      undefined,
    );
  });

  it("paints daily first when 5m is slow", async () => {
    const fetchBars = vi.fn(async (url: string) => {
      if (url.includes("resolution=5")) {
        await new Promise((r) => setTimeout(r, 80));
        return [bar(1), bar(2)];
      }
      return [bar(10), bar(11), bar(12)];
    });
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "AAPL" },
      deps({ fetchBars, fetchTimeoutMs: 200 }),
    );
    expect(result.closes).toEqual([10, 11, 12]);
    expect(fetchBars).toHaveBeenCalledWith(
      expect.stringContaining("resolution=D"),
      undefined,
    );
  });

  it("uses daily memory without waiting on 5m", async () => {
    const fetchBars = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 100));
      return [bar(1), bar(2)];
    });
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "DAILYMEM" },
      deps({
        peek: (parts) =>
          parts.resolution === "D" ? [bar(20), bar(21)] : null,
        fetchBars,
      }),
    );
    expect(result).toEqual({ closes: [20, 21], fromNetwork: false });
  });

  it("reuses in-flight promise for the same symbol", async () => {
    const resolvers: Array<(bars: OhlcvBar[]) => void> = [];
    const fetchBars = vi.fn(
      () =>
        new Promise<OhlcvBar[]>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    const a = loadSearchPreviewCloses(
      { assetType: "stock", symbol: "MSFT" },
      deps({ fetchBars }),
    );
    const b = loadSearchPreviewCloses(
      { assetType: "stock", symbol: "MSFT" },
      deps({ fetchBars }),
    );
    // Cold path races 5m + daily → two fetches, one shared inflight task.
    expect(fetchBars).toHaveBeenCalledTimes(2);
    for (const resolve of resolvers) resolve([bar(3), bar(4)]);
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra.closes).toEqual([3, 4]);
    expect(rb.closes).toEqual([3, 4]);
  });

  it("revisit hits candle memory", async () => {
    const parts = searchPreviewCandleParts("stock", "SPARK2");
    await writeCandleCache(parts, [bar(10), bar(11)]);
    const fetchBars = vi.fn(async () => [bar(99)]);
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "SPARK2" },
      {
        peek: peekCandleCache,
        write: writeCandleCache,
        fetchBars,
      },
    );
    expect(result.closes).toEqual([10, 11]);
    expect(result.fromNetwork).toBe(false);
    expect(fetchBars).not.toHaveBeenCalled();
  });
});
