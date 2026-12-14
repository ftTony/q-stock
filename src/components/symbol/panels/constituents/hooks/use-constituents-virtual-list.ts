"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { ROW_HEIGHT_FALLBACK, ROW_OVERSCAN } from "../constituents-model";

type Params<T> = {
  rows: T[];
  scrollRef: RefObject<HTMLDivElement | null>;
  onScroll?: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
};

/** Virtual window over the sorted rows, plus bottom-triggered paging. */
export function useConstituentsVirtualList<T>({
  rows,
  scrollRef,
  onScroll,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: Params<T>) {
  const [viewportH, setViewportH] = useState(480);
  const [rowHeight, setRowHeight] = useState(ROW_HEIGHT_FALLBACK);
  const [startIndex, setStartIndex] = useState(0);
  const startIndexRef = useRef(0);
  const rowHeightMeasuredRef = useRef(false);
  // A native scroll paints immediately, but a plain setState is asynchronous:
  // during a fast fling the browser scrolls past the old row window before
  // React commits the new one, leaving a long blank spacer gap. We coalesce
  // scroll events into one rAF and commit with flushSync so the correct rows
  // are in the DOM before the frame is painted.
  const scrollRafRef = useRef<number | null>(null);
  const loadingRef = useRef(false);

  const measureRowRef = useCallback((node: HTMLTableRowElement | null) => {
    if (!node || rowHeightMeasuredRef.current) return;
    // offsetHeight is the integer layout height; getBoundingClientRect can
    // return fractional values that accumulate into spacer drift over a
    // several-thousand-row list (and show up as blank/offset regions).
    const h = node.offsetHeight;
    if (h > 0) {
      rowHeightMeasuredRef.current = true;
      setRowHeight(h);
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setViewportH(el.clientHeight || 480);
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [scrollRef]);

  // Drop any queued scroll commit on unmount / symbol change so a stale frame
  // never writes a start index for a list that has been replaced.
  useEffect(
    () => () => {
      if (scrollRafRef.current != null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    },
    [],
  );

  const visibleCount = Math.ceil(viewportH / rowHeight) + ROW_OVERSCAN * 2;
  const safeStart = Math.min(startIndex, Math.max(0, rows.length - 1));
  const endIndex = Math.min(rows.length, safeStart + visibleCount);
  const visibleRows = rows.slice(safeStart, endIndex);
  const topPad = safeStart * rowHeight;
  const bottomPad = Math.max(0, (rows.length - endIndex) * rowHeight);

  const resetToTop = useCallback(() => {
    startIndexRef.current = 0;
    setStartIndex(0);
  }, []);

  const handleScroll = () => {
    onScroll?.();
    const el = scrollRef.current;
    if (!el) return;
    const next = Math.max(
      0,
      Math.floor(el.scrollTop / rowHeight) - ROW_OVERSCAN,
    );
    if (next !== startIndexRef.current) {
      // Mark the pending target so a burst of scroll events coalesces into a
      // single commit, then flush it synchronously next frame.
      startIndexRef.current = next;
      if (scrollRafRef.current == null) {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null;
          const node = scrollRef.current;
          if (!node) return;
          // Recompute from the live DOM: sorting or a list swap can move
          // scrollTop after this frame was queued, so a cached index would be
          // stale. The synchronous commit puts the right rows in before paint.
          const target = Math.max(
            0,
            Math.floor(node.scrollTop / rowHeight) - ROW_OVERSCAN,
          );
          startIndexRef.current = target;
          flushSync(() => setStartIndex(target));
        });
      }
    }
    if (!hasNextPage || isFetchingNextPage || loadingRef.current) {
      return;
    }
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 320) {
      loadingRef.current = true;
      void fetchNextPage().finally(() => {
        loadingRef.current = false;
      });
    }
  };

  return {
    visibleRows,
    topPad,
    bottomPad,
    handleScroll,
    measureRowRef,
    resetToTop,
  };
}
