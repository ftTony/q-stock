import { afterEach, describe, expect, it } from "vitest";
import {
  patchSymbolViewPrefs,
  readLastResolutionFallback,
  readSymbolViewPrefs,
  resolveInitialResolution,
} from "@/lib/symbol/symbol-view-prefs";

const storage = new Map<string, string>();

afterEach(() => {
  storage.clear();
});

describe("symbol-view-prefs", () => {
  beforeAllPolyfill();

  it("persists resolution and tabs per identity", () => {
    patchSymbolViewPrefs("stock", "AAPL", {
      resolution: "W",
      tab: "derivatives",
      stackTab: "ai",
    });
    expect(readSymbolViewPrefs("stock", "AAPL")).toEqual({
      resolution: "W",
      tab: "derivatives",
      stackTab: "ai",
    });
    expect(readSymbolViewPrefs("stock", "NVDA")).toEqual({});
  });

  it("falls back to last resolution globally", () => {
    patchSymbolViewPrefs("stock", "AAPL", { resolution: "5" });
    expect(readLastResolutionFallback()).toBe("5");
    expect(resolveInitialResolution("hk", "700")).toBe("5");
  });

  it("ignores invalid values", () => {
    storage.set(
      "qstock.symbolView.v1",
      JSON.stringify({
        "stock:BAD": { resolution: "nope", tab: "zzz", stackTab: "no" },
      }),
    );
    expect(readSymbolViewPrefs("stock", "BAD")).toEqual({});
  });
});

function beforeAllPolyfill() {
  // vitest runs this file's describe once; install localStorage shim once.
  if (typeof window === "undefined") {
    (globalThis as { window?: object }).window = globalThis as object;
  }
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
      removeItem: (k: string) => {
        storage.delete(k);
      },
    },
  });
}
