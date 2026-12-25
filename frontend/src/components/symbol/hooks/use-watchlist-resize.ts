"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  SYMBOL_LAYOUT_KEY,
  type SymbolLayoutPrefs,
} from "@/components/symbol/hooks/use-symbol-layout-prefs";
import { readStoredPaneSize, usePaneResize } from "@/hooks/use-pane-resize";

const STORAGE_KEY = "qstock.symbolWatchlistWidth.v1";
const OPEN_KEY = "qstock.symbolWatchlistOpen.v1";
export const WATCH_MIN = 180;
export const WATCH_MAX = 420;
export const WATCH_DEFAULT = 260;

/** Persist width — shared with route fallback so soft-nav skeleton matches. */
export function readWatchlistWidth(): number {
  return readStoredPaneSize(STORAGE_KEY, WATCH_DEFAULT, WATCH_MIN, WATCH_MAX);
}

/**
 * Whether the left watchlist should occupy layout width.
 * Prefers layout prefs v2; falls back to legacy open key.
 * First visit: closed (skip watchlist quote poll on critical path).
 */
export function readWatchlistOpen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(SYMBOL_LAYOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SymbolLayoutPrefs>;
      if (typeof parsed.modules?.watchlist === "boolean") {
        return parsed.modules.watchlist;
      }
    }
    const legacy = localStorage.getItem(OPEN_KEY);
    if (legacy === null) return false;
    return legacy !== "0";
  } catch {
    return false;
  }
}

/** Left watchlist width + open state (default closed for first visit). */
export function useWatchlistResize() {
  const {
    size: width,
    dragging,
    onResizeStart,
    nudgeSize: nudgeWidth,
    resetSize: resetWidth,
  } = usePaneResize({
    axis: "x",
    min: WATCH_MIN,
    max: WATCH_MAX,
    defaultSize: WATCH_DEFAULT,
    storageKey: STORAGE_KEY,
    initialSize: WATCH_DEFAULT,
    hydrate: "layout",
    documentClass: "aw-rail-resizing",
  });

  const [open, setOpenState] = useState(false);
  /** True briefly after open toggle / hydrate — chart debounces resize. */
  const [settling, setSettling] = useState(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pulseSettling = useCallback(() => {
    setSettling(true);
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      setSettling(false);
    }, 200);
  }, []);

  // Before paint so open watchlist does not flash away after loading.tsx.
  useLayoutEffect(() => {
    const nextOpen = readWatchlistOpen();
    setOpenState(nextOpen);
    // Hydrate-open shrinks the chart column — mark settling so RO coalesces.
    if (nextOpen) pulseSettling();
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, [pulseSettling]);

  const setOpen = useCallback(
    (next: boolean | ((v: boolean) => boolean)) => {
      setOpenState((prev) => {
        const value = typeof next === "function" ? next(prev) : next;
        if (value === prev) return prev;
        try {
          localStorage.setItem(OPEN_KEY, value ? "1" : "0");
        } catch {
          /* ignore */
        }
        queueMicrotask(() => pulseSettling());
        return value;
      });
    },
    [pulseSettling],
  );

  return {
    width,
    open,
    setOpen,
    dragging,
    settling,
    onResizeStart,
    nudgeWidth,
    resetWidth,
  };
}
