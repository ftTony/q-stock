"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePaneResize } from "@/hooks/use-pane-resize";

export const STACK_BOTTOM_HEIGHT_KEY = "qstock.symbolStackBottom.v1";
export const STACK_BOTTOM_COLLAPSED_KEY = "qstock.symbolStackBottomCollapsed.v1";
export const STACK_BOTTOM_MIN = 220;
export const STACK_BOTTOM_DEFAULT = 360;
/** Tab strip (~36) + resizer hit area — content hidden when collapsed. */
export const STACK_BOTTOM_COLLAPSED_H = 40;

function maxHeight(): number {
  if (typeof window === "undefined") return 480;
  return Math.round(window.innerHeight * 0.55);
}

function readCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STACK_BOTTOM_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(STACK_BOTTOM_COLLAPSED_KEY, value ? "1" : "0");
  } catch {
    /* ignore */
  }
}

/** Desktop stack-layout bottom panel height with localStorage. */
export function useStackBottomResize() {
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;

  const setCollapsedPersist = useCallback((next: boolean) => {
    setCollapsed(next);
    writeCollapsed(next);
  }, []);

  const {
    size: height,
    dragging,
    onResizeStart,
    resetSize,
  } = usePaneResize({
    axis: "y",
    invert: true, // handle above pane: drag up → taller
    min: STACK_BOTTOM_MIN,
    max: maxHeight,
    defaultSize: STACK_BOTTOM_DEFAULT,
    storageKey: STACK_BOTTOM_HEIGHT_KEY,
    initialSize: STACK_BOTTOM_DEFAULT,
    hydrate: "effect",
    onDragBegin: () => {
      // Dragging while collapsed restores the panel first.
      if (collapsedRef.current) setCollapsedPersist(false);
    },
  });

  useEffect(() => {
    setCollapsed(readCollapsed());
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsedPersist(!collapsedRef.current);
  }, [setCollapsedPersist]);

  const expand = useCallback(() => {
    if (collapsedRef.current) setCollapsedPersist(false);
  }, [setCollapsedPersist]);

  const resetHeight = useCallback(() => {
    resetSize();
    setCollapsedPersist(false);
  }, [resetSize, setCollapsedPersist]);

  const displayHeight = collapsed ? STACK_BOTTOM_COLLAPSED_H : height;

  return {
    height: displayHeight,
    expandedHeight: height,
    collapsed,
    dragging,
    onResizeStart,
    resetHeight,
    toggleCollapsed,
    expand,
  };
}

export function clearStackBottomHeight() {
  try {
    localStorage.removeItem(STACK_BOTTOM_HEIGHT_KEY);
    localStorage.removeItem(STACK_BOTTOM_COLLAPSED_KEY);
  } catch {
    /* ignore */
  }
}
