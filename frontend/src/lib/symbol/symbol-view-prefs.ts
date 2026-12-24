/**
 * Per-symbol workbench view prefs (resolution + tabs) in localStorage.
 */

import type { StackBottomTab } from "@/components/symbol/page/symbol-stack-bottom-tabs";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-types";
import type { AssetType, CandleResolution } from "@/lib/types";

const STORAGE_KEY = "qstock.symbolView.v1";
const GLOBAL_RESOLUTION_KEY = "qstock.symbolView.lastResolution";

const RESOLUTIONS = new Set<CandleResolution>([
  "T",
  "1",
  "5",
  "D",
  "W",
  "M",
  "Q",
  "Y",
]);

const SIDE_TABS = new Set<SymbolTab>([
  "chart",
  "derivatives",
  "fundamentals",
  "news",
  "press",
  "comments",
  "constituents",
  "overview",
  "earnings",
  "profile",
  "ai",
]);

const STACK_TABS = new Set<StackBottomTab>([
  "news",
  "constituents",
  "press",
  "trade",
  "ai",
  "comments",
  "derivatives",
  "earnings",
  "profile",
]);

export type SymbolViewPrefs = {
  resolution?: CandleResolution;
  tab?: SymbolTab;
  stackTab?: StackBottomTab;
};

function identityKey(assetType: AssetType, symbol: string): string {
  return `${assetType}:${symbol.toUpperCase().trim()}`;
}

function readAll(): Record<string, SymbolViewPrefs> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, SymbolViewPrefs>;
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, SymbolViewPrefs>): void {
  if (typeof window === "undefined") return;
  try {
    // Cap entries so prefs don't grow without bound.
    const entries = Object.entries(map);
    const capped =
      entries.length > 80 ? Object.fromEntries(entries.slice(-80)) : map;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
  } catch {
    /* quota */
  }
}

function parseResolution(v: unknown): CandleResolution | undefined {
  return typeof v === "string" && RESOLUTIONS.has(v as CandleResolution)
    ? (v as CandleResolution)
    : undefined;
}

function parseTab(v: unknown): SymbolTab | undefined {
  return typeof v === "string" && SIDE_TABS.has(v as SymbolTab)
    ? (v as SymbolTab)
    : undefined;
}

function parseStackTab(v: unknown): StackBottomTab | undefined {
  return typeof v === "string" && STACK_TABS.has(v as StackBottomTab)
    ? (v as StackBottomTab)
    : undefined;
}

export function readSymbolViewPrefs(
  assetType: AssetType,
  symbol: string,
): SymbolViewPrefs {
  const row = readAll()[identityKey(assetType, symbol)];
  if (!row || typeof row !== "object") return {};
  return {
    resolution: parseResolution(row.resolution),
    tab: parseTab(row.tab),
    stackTab: parseStackTab(row.stackTab),
  };
}

export function patchSymbolViewPrefs(
  assetType: AssetType,
  symbol: string,
  patch: SymbolViewPrefs,
): void {
  if (!symbol.trim()) return;
  const key = identityKey(assetType, symbol);
  const map = readAll();
  const prev = map[key] ?? {};
  const next: SymbolViewPrefs = {
    resolution: patch.resolution ?? prev.resolution,
    tab: patch.tab ?? prev.tab,
    stackTab: patch.stackTab ?? prev.stackTab,
  };
  map[key] = next;
  writeAll(map);
  if (next.resolution) {
    try {
      window.localStorage.setItem(GLOBAL_RESOLUTION_KEY, next.resolution);
    } catch {
      /* ignore */
    }
  }
}

export function readLastResolutionFallback(): CandleResolution {
  if (typeof window === "undefined") return "D";
  try {
    const raw = window.localStorage.getItem(GLOBAL_RESOLUTION_KEY);
    return parseResolution(raw) ?? "D";
  } catch {
    return "D";
  }
}

export function resolveInitialResolution(
  assetType: AssetType,
  symbol: string,
): CandleResolution {
  const prefs = readSymbolViewPrefs(assetType, symbol);
  return prefs.resolution ?? readLastResolutionFallback();
}
