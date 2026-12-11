import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  isIndicatorFavorite,
  listIndicatorFavorites,
  pullIndicatorFavoritesFromCloud,
  resetIndicatorFavoritesForTests,
  toggleIndicatorFavorite,
} from "@/components/charts/indicators/chart-indicator-favorites";

describe("chart-indicator-favorites", () => {
  beforeEach(() => {
    resetIndicatorFavoritesForTests();
    vi.unstubAllGlobals();
  });

  it("toggles favorites locally", () => {
    expect(listIndicatorFavorites()).toEqual([]);
    toggleIndicatorFavorite("ma");
    expect(isIndicatorFavorite("ma")).toBe(true);
    toggleIndicatorFavorite("ma");
    expect(isIndicatorFavorite("ma")).toBe(false);
  });

  it("merges cloud LWW preferring newer dirty local", async () => {
    toggleIndicatorFavorite("ema");
    const localAt = new Date().toISOString();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            prefs: {
              indicatorFavorites: ["rsi"],
              updatedAt: new Date(Date.now() - 60_000).toISOString(),
            },
          }),
          { status: 200 },
        ),
      ),
    );

    await pullIndicatorFavoritesFromCloud();
    expect(listIndicatorFavorites()).toContain("ema");
    expect(listIndicatorFavorites()).not.toContain("rsi");
    expect(localAt).toBeTruthy();
  });

  it("takes newer remote when local is not dirty", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            prefs: {
              indicatorFavorites: ["macd"],
              updatedAt: new Date().toISOString(),
            },
          }),
          { status: 200 },
        ),
      ),
    );
    await pullIndicatorFavoritesFromCloud();
    expect(listIndicatorFavorites()).toEqual(["macd"]);
  });
});
