"use client";

import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { Layout } from "../constituents-model";

type Params = {
  tableRef: RefObject<HTMLTableElement | null>;
  widthOf: (id: string) => number;
  totalWidth: number;
  setLayout: Dispatch<SetStateAction<Layout>>;
  refreshScrollbar: () => void;
};

/** Column width resizing: DOM-driven live paint, state commit on pointerup. */
export function useConstituentsResize({
  tableRef,
  widthOf,
  totalWidth,
  setLayout,
  refreshScrollbar,
}: Params) {
  const [resizingId, setResizingId] = useState<string | null>(null);
  const resizeRef = useRef<{
    id: string;
    startX: number;
    startWidth: number;
    startTotal: number;
  } | null>(null);
  const pendingWidthRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);
  /** Column currently showing the resize guide line (DOM-driven, no re-render). */
  const hoverLineColRef = useRef<string | null>(null);

  const applyResizeHover = (colId: string | null) => {
    const table = tableRef.current;
    if (!table) return;
    if (hoverLineColRef.current) {
      table
        .querySelectorAll(`[data-resize-col="${hoverLineColRef.current}"]`)
        .forEach((el) => el.classList.remove("qt-resize-hover-line"));
    }
    hoverLineColRef.current = colId;
    if (colId) {
      table
        .querySelectorAll(`[data-resize-col="${colId}"]`)
        .forEach((el) => el.classList.add("qt-resize-hover-line"));
    }
  };

  const startResize = (event: ReactPointerEvent<HTMLSpanElement>, id: string) => {
    event.preventDefault();
    event.stopPropagation();
    resizeRef.current = {
      id,
      startX: event.clientX,
      startWidth: widthOf(id),
      startTotal: totalWidth,
    };
    pendingWidthRef.current = widthOf(id);
    setResizingId(id);
  };

  useEffect(() => {
    if (!resizingId) return;

    // Keep the ↔ resize cursor and suppress text selection for the whole drag,
    // even when the pointer leaves the 6px handle or crosses sticky cells.
    const cursorStyle = document.createElement("style");
    cursorStyle.dataset.qstockColResize = "true";
    cursorStyle.textContent =
      ".qstock-col-resizing, .qstock-col-resizing * { cursor: col-resize !important; user-select: none !important; }";
    document.head.appendChild(cursorStyle);
    document.body.classList.add("qstock-col-resizing");
    const clearCursor = () => {
      document.body.classList.remove("qstock-col-resizing");
      cursorStyle.remove();
    };

    // While dragging, update only the table's CSS variables. Committing the
    // width to React state on every pointermove re-renders every cell and
    // makes resizing visibly laggy on wide tables.
    const paint = (width: number) => {
      const table = tableRef.current;
      const drag = resizeRef.current;
      if (!table || !drag) return;
      table.style.setProperty(`--cw-${drag.id}`, `${width}px`);
      table.style.width = `${drag.startTotal + width - drag.startWidth}px`;
      refreshScrollbar();
    };

    const onMove = (event: PointerEvent) => {
      const drag = resizeRef.current;
      if (!drag) return;
      pendingWidthRef.current = Math.max(
        48,
        Math.min(420, Math.round(drag.startWidth + event.clientX - drag.startX)),
      );
      if (frameRef.current != null) return;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        if (pendingWidthRef.current != null) paint(pendingWidthRef.current);
      });
    };

    const onEnd = () => {
      const drag = resizeRef.current;
      const width = pendingWidthRef.current;
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      if (drag && width != null && width !== drag.startWidth) {
        setLayout((prev) => ({
          ...prev,
          widths: { ...prev.widths, [drag.id]: width },
        }));
        paint(width);
      }
      resizeRef.current = null;
      pendingWidthRef.current = null;
      clearCursor();
      setResizingId(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      clearCursor();
    };
  }, [resizingId, refreshScrollbar, setLayout, tableRef]);

  return { resizingId, startResize, applyResizeHover };
}
