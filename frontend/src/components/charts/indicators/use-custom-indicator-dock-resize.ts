"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

const STORAGE_KEY = "qstock.customIndicatorDockHeight.v1";
const MIN_H = 160;
const DEFAULT_H = 320;

function maxHeight(): number {
  if (typeof window === "undefined") return 480;
  return Math.round(window.innerHeight * 0.7);
}

function clamp(n: number): number {
  return Math.min(maxHeight(), Math.max(MIN_H, Math.round(n)));
}

function readHeight(): number {
  if (typeof window === "undefined") return DEFAULT_H;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? clamp(n) : clamp(DEFAULT_H);
  } catch {
    return clamp(DEFAULT_H);
  }
}

/** Drag the top hairline to resize the chart-bottom script dock. */
export function useCustomIndicatorDockResize() {
  const [height, setHeight] = useState(DEFAULT_H);
  const [dragging, setDragging] = useState(false);
  const heightRef = useRef(height);
  heightRef.current = height;

  useEffect(() => {
    setHeight(readHeight());
  }, []);

  const persist = useCallback((next: number) => {
    const value = clamp(next);
    setHeight(value);
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      /* ignore */
    }
  }, []);

  const onResizeStart = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      e.preventDefault();
      const startY = e.clientY;
      const startH = heightRef.current;
      setDragging(true);

      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);

      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = "ns-resize";
      document.body.style.userSelect = "none";

      const cleanup = () => {
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
      };

      const onMove = (ev: PointerEvent) => {
        setHeight(clamp(startH + (startY - ev.clientY)));
      };
      const onUp = (ev: PointerEvent) => {
        persist(startH + (startY - ev.clientY));
        setDragging(false);
        cleanup();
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
    [persist],
  );

  return { height, dragging, onResizeStart };
}
