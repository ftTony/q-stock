"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

export type PaneResizeAxis = "x" | "y";

export type UsePaneResizeOptions = {
  axis: PaneResizeAxis;
  /**
   * When true, decreasing client coord increases size
   * (rail handle on the left; bottom-pane handle on top).
   */
  invert?: boolean;
  min: number;
  /** Static max, or viewport-relative (re-evaluated on each clamp). */
  max: number | (() => number);
  defaultSize: number;
  storageKey: string;
  /** SSR / first paint before hydrate — avoid reading localStorage in useState. */
  initialSize?: number;
  /** When to hydrate from localStorage. Default `effect`. */
  hydrate?: "layout" | "effect" | false;
  /** Optional class on `document.documentElement` while dragging. */
  documentClass?: string;
  /** Fired once when a drag begins (e.g. expand a collapsed pane). */
  onDragBegin?: () => void;
};

function resolveMax(max: number | (() => number)): number {
  return typeof max === "function" ? max() : max;
}

export function clampPaneSize(
  n: number,
  min: number,
  max: number | (() => number),
): number {
  return Math.min(resolveMax(max), Math.max(min, Math.round(n)));
}

export function readStoredPaneSize(
  storageKey: string,
  defaultSize: number,
  min: number,
  max: number | (() => number),
): number {
  if (typeof window === "undefined") {
    return clampPaneSize(defaultSize, min, max);
  }
  try {
    const raw = localStorage.getItem(storageKey);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n)
      ? clampPaneSize(n, min, max)
      : clampPaneSize(defaultSize, min, max);
  } catch {
    return clampPaneSize(defaultSize, min, max);
  }
}

function writeStoredPaneSize(storageKey: string, value: number) {
  try {
    localStorage.setItem(storageKey, String(value));
  } catch {
    /* ignore */
  }
}

/**
 * Shared drag-to-resize for workbench panes (width or height).
 * Live-updates size while dragging; persists to localStorage on pointer up.
 */
export function usePaneResize({
  axis,
  invert = false,
  min,
  max,
  defaultSize,
  storageKey,
  initialSize,
  hydrate = "effect",
  documentClass,
  onDragBegin,
}: UsePaneResizeOptions) {
  const [size, setSize] = useState(initialSize ?? defaultSize);
  const [dragging, setDragging] = useState(false);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const onDragBeginRef = useRef(onDragBegin);
  onDragBeginRef.current = onDragBegin;
  const minRef = useRef(min);
  minRef.current = min;
  const maxRef = useRef(max);
  maxRef.current = max;
  const storageKeyRef = useRef(storageKey);
  storageKeyRef.current = storageKey;
  const documentClassRef = useRef(documentClass);
  documentClassRef.current = documentClass;
  const invertRef = useRef(invert);
  invertRef.current = invert;
  const axisRef = useRef(axis);
  axisRef.current = axis;

  const clamp = useCallback((n: number) => {
    return clampPaneSize(n, minRef.current, maxRef.current);
  }, []);

  const applySize = useCallback(
    (next: number) => {
      const value = clamp(next);
      setSize(value);
      writeStoredPaneSize(storageKeyRef.current, value);
      return value;
    },
    [clamp],
  );

  const hydrateFromStorage = useCallback(() => {
    setSize(
      readStoredPaneSize(
        storageKeyRef.current,
        defaultSize,
        minRef.current,
        maxRef.current,
      ),
    );
  }, [defaultSize]);

  useLayoutEffect(() => {
    if (hydrate !== "layout") return;
    hydrateFromStorage();
  }, [hydrate, hydrateFromStorage]);

  useEffect(() => {
    if (hydrate !== "effect") return;
    hydrateFromStorage();
  }, [hydrate, hydrateFromStorage]);

  const onResizeStart = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      e.preventDefault();
      onDragBeginRef.current?.();

      const startCoord = axisRef.current === "x" ? e.clientX : e.clientY;
      const startSize = sizeRef.current;
      setDragging(true);

      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);

      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor =
        axisRef.current === "x" ? "ew-resize" : "ns-resize";
      document.body.style.userSelect = "none";
      const docClass = documentClassRef.current;
      if (docClass) document.documentElement.classList.add(docClass);

      const cleanupCursor = () => {
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        if (docClass) document.documentElement.classList.remove(docClass);
      };

      const deltaFrom = (ev: PointerEvent) => {
        const coord = axisRef.current === "x" ? ev.clientX : ev.clientY;
        const raw = invertRef.current
          ? startCoord - coord
          : coord - startCoord;
        return startSize + raw;
      };

      const onMove = (ev: PointerEvent) => {
        setSize(clamp(deltaFrom(ev)));
      };
      const onUp = (ev: PointerEvent) => {
        applySize(deltaFrom(ev));
        setDragging(false);
        cleanupCursor();
        try {
          target.releasePointerCapture(ev.pointerId);
        } catch {
          /* already released */
        }
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [applySize, clamp],
  );

  const nudgeSize = useCallback(
    (delta: number) => {
      applySize(sizeRef.current + delta);
    },
    [applySize],
  );

  const resetSize = useCallback(() => {
    applySize(defaultSize);
  }, [applySize, defaultSize]);

  return {
    size,
    setSize,
    dragging,
    onResizeStart,
    applySize,
    nudgeSize,
    resetSize,
    sizeRef,
    clamp,
  };
}
