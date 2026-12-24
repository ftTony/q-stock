"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

type Params = {
  scrollRef: RefObject<HTMLDivElement | null>;
  stickyWidth: number;
  /** Changes when the column layout changes — recomputes the thumb geometry. */
  refreshKey: unknown;
  columnCount: number;
};

/** Custom horizontal thumb over the scrollable region (right of the frozen pair). */
export function useConstituentsHorizontalScrollbar({
  scrollRef,
  stickyWidth,
  refreshKey,
  columnCount,
}: Params) {
  const hThumbRef = useRef<HTMLDivElement | null>(null);
  const hDragRef = useRef<{
    startX: number;
    startScroll: number;
    trackWidth: number;
    thumbWidth: number;
  } | null>(null);
  const [hDragging, setHDragging] = useState(false);
  // Kept in a ref so the stable `refresh` callback always reads the latest
  // sticky width (and callers need not re-bind handlers while resizing).
  const stickyWidthRef = useRef(stickyWidth);
  stickyWidthRef.current = stickyWidth;

  const refresh = useCallback(() => {
    const el = scrollRef.current;
    const thumb = hThumbRef.current;
    if (!el || !thumb) return;
    const trackWidth = Math.max(0, el.clientWidth - stickyWidthRef.current);
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const ratio =
      trackWidth > 0 && el.scrollWidth > 0
        ? Math.min(1, trackWidth / (el.scrollWidth - stickyWidthRef.current || 1))
        : 1;
    const thumbWidth = Math.max(24, Math.min(trackWidth, trackWidth * ratio));
    const maxThumbLeft = Math.max(0, trackWidth - thumbWidth);
    const left = maxScroll > 0 ? (el.scrollLeft / maxScroll) * maxThumbLeft : 0;
    thumb.style.width = `${thumbWidth}px`;
    thumb.style.transform = `translateX(${left}px)`;
    thumb.style.visibility = maxScroll > 0 ? "visible" : "hidden";
  }, [scrollRef]);

  useEffect(() => {
    refresh();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(refresh);
    observer.observe(el);
    return () => observer.disconnect();
  }, [refresh, scrollRef, stickyWidth, refreshKey, columnCount]);

  useEffect(() => {
    if (!hDragging) return;
    const onMove = (event: PointerEvent) => {
      const drag = hDragRef.current;
      const el = scrollRef.current;
      if (!drag || !el) return;
      const maxThumbLeft = Math.max(0, drag.trackWidth - drag.thumbWidth);
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const delta =
        maxThumbLeft > 0
          ? ((event.clientX - drag.startX) / maxThumbLeft) * maxScroll
          : 0;
      el.scrollLeft = drag.startScroll + delta;
    };
    const onEnd = () => {
      hDragRef.current = null;
      setHDragging(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [hDragging, scrollRef]);

  const startHorizontalDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const el = scrollRef.current;
    const thumb = hThumbRef.current;
    if (!el || !thumb) return;
    hDragRef.current = {
      startX: event.clientX,
      startScroll: el.scrollLeft,
      trackWidth: Math.max(0, el.clientWidth - stickyWidthRef.current),
      thumbWidth: thumb.offsetWidth,
    };
    setHDragging(true);
  };

  return { hThumbRef, hDragging, startHorizontalDrag, refresh };
}
