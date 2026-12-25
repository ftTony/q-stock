"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { usePaneResize } from "@/hooks/use-pane-resize";

const WIDTH_KEY = "qstock.symbolRailWidth.v1";
const OPEN_KEY = "qstock.symbolRailOpen.v1";
export const RAIL_MIN = 300;
export const RAIL_MAX = 560;
export const RAIL_DEFAULT = 360;

function isDesktopViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 1024px)").matches;
}

function readOpen(): boolean {
  // H5 / tablet: never auto-open the in-flow rail (use plan drawer instead).
  if (!isDesktopViewport()) return false;
  try {
    const raw = localStorage.getItem(OPEN_KEY);
    // Desktop first visit: open — quote / plan rail is the primary side panel.
    if (raw === null) return true;
    return raw !== "0";
  } catch {
    return true;
  }
}

/** Desktop rail width + open state with localStorage. */
export function useRailResize() {
  const {
    size: width,
    dragging,
    onResizeStart,
    nudgeSize: nudgeWidth,
    resetSize: resetWidth,
  } = usePaneResize({
    axis: "x",
    invert: true, // handle left of rail: move left → wider
    min: RAIL_MIN,
    max: RAIL_MAX,
    defaultSize: RAIL_DEFAULT,
    storageKey: WIDTH_KEY,
    initialSize: RAIL_DEFAULT,
    hydrate: "layout",
    documentClass: "aw-rail-resizing",
  });

  // Start closed — avoids H5 flash before media/localStorage sync.
  const [open, setOpenState] = useState(false);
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

  // Before paint so desktop rail matches storage (fallback skeleton already reserves it).
  useLayoutEffect(() => {
    const nextOpen = readOpen();
    setOpenState(nextOpen);
    if (nextOpen) pulseSettling();
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, [pulseSettling]);

  // Crossing below lg: force-close in-flow rail (plan opens via mobile drawer).
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (!mq.matches) setOpenState(false);
      else {
        const next = readOpen();
        setOpenState(next);
        if (next) pulseSettling();
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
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
