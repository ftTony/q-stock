"use client";

import { useCallback, useEffect, useState } from "react";
import {
  defaultWidth,
  loadLayout,
  STORAGE_KEY,
  type Layout,
} from "../constituents-model";

/** Column order / widths survive tab switches and reloads. */
export function useConstituentsLayout() {
  const [layout, setLayout] = useState<Layout>(loadLayout);
  const { order, widths } = layout;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // Storage can be disabled; layout still works for this session.
    }
  }, [layout]);

  // Stable so the memoized column definitions (and their derived widths) do
  // not get invalidated on every high-frequency scroll render.
  const widthOf = useCallback(
    (id: string) => widths[id] ?? defaultWidth(id),
    [widths],
  );

  return { layout, order, widths, widthOf, setLayout };
}
