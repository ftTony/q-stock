import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OhlcvBar } from "@/lib/types";
import {
  SEARCH_PREVIEW_LOOKBACK_SEC,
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

  it("fetches 5m on cold miss", async () => {
    const fetchBars = vi.fn(async () => [bar(7), bar(8)]);
    const write = vi.fn(async () => undefined);
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "NVDA" },
      deps({ fetchBars, write }),
    );
    expect(result).toEqual({ closes: [7, 8], fromNetwork: true });
    expect(fetchBars).toHaveBeenCalledWith(
      expect.stringContaining("resolution=5"),
      undefined,
    );
    expect(fetchBars).toHaveBeenCalledWith(
      expect.stringContaining(
        `from=${1_700_000_000 - SEARCH_PREVIEW_LOOKBACK_SEC}`,
      ),
      undefined,
    );
  });

  it("falls back to daily when 5m times out", async () => {
    const fetchBars = vi.fn(async (url: string) => {
      if (url.includes("resolution=5")) {
        await new Promise((r) => setTimeout(r, 50));
        return [bar(1), bar(2)];
      }
      return [bar(10), bar(11), bar(12)];
    });
    const result = await loadSearchPreviewCloses(
      { assetType: "stock", symbol: "AAPL" },
      deps({ fetchBars, fetchTimeoutMs: 10 }),
    );
    expect(result.closes).toEqual([10, 11, 12]);
    expect(fetchBars).toHaveBeenCalledWith(
      expect.stringContaining("resolution=D"),
      undefined,
    );
  });

  it("reuses in-flight promise for the same symbol", async () => {
    let resolveFetch: ((bars: OhlcvBar[]) => void) | undefined;
    const fetchBars = vi.fn(
      () =>
        new Promise<OhlcvBar[]>((resolve) => {
          resolveFetch = resolve;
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
    expect(fetchBars).toHaveBeenCalledTimes(1);
    resolveFetch?.([bar(3), bar(4)]);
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
