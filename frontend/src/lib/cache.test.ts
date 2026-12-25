import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cachedFetch,
  clearMemoryCacheForTests,
  deleteCached,
  getCached,
  setCached,
} from "@/lib/cache";

describe("cache (memory-only)", () => {
  beforeEach(() => {
    clearMemoryCacheForTests();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T00:00:00.000Z"));
  });

  afterEach(() => {
    clearMemoryCacheForTests();
    vi.useRealTimers();
    delete process.env.CACHE_MEMORY_MAX;
  });

  it("hits within TTL and misses after expiry", async () => {
    await setCached("k:ttl", { n: 1 }, 5_000);
    expect(await getCached<{ n: number }>("k:ttl")).toEqual({ n: 1 });

    vi.advanceTimersByTime(5_001);
    expect(await getCached("k:ttl")).toBeNull();
  });

  it("cachedFetch stores fetcher result", async () => {
    let calls = 0;
    const v1 = await cachedFetch("k:fetch", 60_000, async () => {
      calls += 1;
      return "ok";
    });
    const v2 = await cachedFetch("k:fetch", 60_000, async () => {
      calls += 1;
      return "again";
    });
    expect(v1).toBe("ok");
    expect(v2).toBe("ok");
    expect(calls).toBe(1);
  });

  it("evicts oldest when over CACHE_MEMORY_MAX", async () => {
    // Floor is 50 (see memoryMaxEntries); fill past the cap.
    process.env.CACHE_MEMORY_MAX = "50";
    clearMemoryCacheForTests();

    for (let i = 0; i < 51; i++) {
      await setCached(`k:${i}`, i, 60_000);
    }

    expect(await getCached("k:0")).toBeNull();
    expect(await getCached("k:50")).toBe(50);
  });

  it("deleteCached removes entry", async () => {
    await setCached("k:del", true, 60_000);
    await deleteCached("k:del");
    expect(await getCached("k:del")).toBeNull();
  });
});
