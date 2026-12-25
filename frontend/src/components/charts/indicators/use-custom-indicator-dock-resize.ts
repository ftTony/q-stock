"use client";

import { usePaneResize } from "@/hooks/use-pane-resize";

const STORAGE_KEY = "qstock.customIndicatorDockHeight.v1";
const MIN_H = 160;
const DEFAULT_H = 320;

function maxHeight(): number {
  if (typeof window === "undefined") return 480;
  return Math.round(window.innerHeight * 0.7);
}

/** Drag the top hairline to resize the chart-bottom script dock. */
export function useCustomIndicatorDockResize() {
  const { size: height, dragging, onResizeStart } = usePaneResize({
    axis: "y",
    invert: true,
    min: MIN_H,
    max: maxHeight,
    defaultSize: DEFAULT_H,
    storageKey: STORAGE_KEY,
    initialSize: DEFAULT_H,
    hydrate: "effect",
  });

  return { height, dragging, onResizeStart };
}
