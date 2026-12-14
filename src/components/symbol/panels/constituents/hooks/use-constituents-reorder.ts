"use client";

import {
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { Layout } from "../constituents-model";

/** Minimal header shape needed for the drag gesture (shared with the screener). */
export type DragColumn = { id: string; label: string };

type ColDrag = {
  id: string;
  label: string;
  startX: number;
  startY: number;
  active: boolean;
};

type Params = {
  tableRef: RefObject<HTMLTableElement | null>;
  setLayout: Dispatch<SetStateAction<Layout>>;
  isResizing: boolean;
};

/**
 * Column reorder via Pointer Events (no HTML5 DnD, no extra package).
 * The gesture starts on the header cell; a small movement threshold keeps a
 * plain click available for sorting. Drag state lives in refs and all visual
 * feedback is applied to the DOM directly, so dragging never re-renders the
 * (virtualized) table. This also avoids the native-DnD pitfalls where a
 * button or text selection silently swallows dragstart.
 */
export function useConstituentsReorder({
  tableRef,
  setLayout,
  isResizing,
}: Params) {
  const colDragRef = useRef<ColDrag | null>(null);
  const dragTargetRef = useRef<string | null>(null);
  const justDraggedRef = useRef(false);
  const ghostRef = useRef<HTMLDivElement | null>(null);

  const startColDrag = (
    event: ReactPointerEvent<HTMLTableCellElement>,
    col: DragColumn,
  ) => {
    if (event.button !== 0 || isResizing) return;
    colDragRef.current = {
      id: col.id,
      label: col.label,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    };
  };

  useEffect(() => {
    const findTargetCol = (x: number, y: number): string | null => {
      const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>(
        "th[data-col-id]",
      );
      if (hit?.dataset.colId) return hit.dataset.colId;
      // Fallback for pointers over body rows: match by column x-range.
      const ths = tableRef.current?.querySelectorAll<HTMLElement>(
        "thead th[data-col-id]",
      );
      if (!ths) return null;
      for (const node of Array.from(ths)) {
        const r = node.getBoundingClientRect();
        if (x >= r.left && x <= r.right) return node.dataset.colId ?? null;
      }
      return null;
    };

    const clearHighlights = () => {
      tableRef.current
        ?.querySelectorAll(".qt-col-drop-target, .qt-col-drag-source")
        .forEach((el) =>
          el.classList.remove("qt-col-drop-target", "qt-col-drag-source"),
        );
      dragTargetRef.current = null;
    };

    const onMove = (event: PointerEvent) => {
      const drag = colDragRef.current;
      if (!drag) return;
      if (!drag.active) {
        if (
          Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <
          5
        ) {
          return;
        }
        drag.active = true;
        document.body.classList.add("qstock-col-grabbing");
        if (ghostRef.current) {
          ghostRef.current.textContent = drag.label;
          ghostRef.current.style.display = "block";
          tableRef.current
            ?.querySelectorAll(`th[data-col-id="${drag.id}"]`)
            .forEach((el) => el.classList.add("qt-col-drag-source"));
        }
      }
      event.preventDefault();
      if (ghostRef.current) {
        ghostRef.current.style.left = `${event.clientX + 14}px`;
        ghostRef.current.style.top = `${event.clientY + 14}px`;
      }
      const targetId = findTargetCol(event.clientX, event.clientY);
      if (targetId !== dragTargetRef.current) {
        clearHighlights();
        dragTargetRef.current = targetId;
        if (targetId && targetId !== drag.id) {
          tableRef.current
            ?.querySelectorAll(`th[data-col-id="${targetId}"]`)
            .forEach((el) => el.classList.add("qt-col-drop-target"));
        }
        if (targetId === drag.id) {
          tableRef.current
            ?.querySelectorAll(`th[data-col-id="${drag.id}"]`)
            .forEach((el) => el.classList.add("qt-col-drag-source"));
        }
      }
    };

    const onUp = () => {
      const drag = colDragRef.current;
      colDragRef.current = null;
      document.body.classList.remove("qstock-col-grabbing");
      if (ghostRef.current) ghostRef.current.style.display = "none";
      if (!drag?.active) {
        clearHighlights();
        return;
      }
      // Suppress the click that follows pointerup so the sort button does not
      // fire after a drag.
      justDraggedRef.current = true;
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 0);
      const targetId = dragTargetRef.current;
      clearHighlights();
      if (!targetId || targetId === drag.id) return;
      setLayout((prev) => {
        const next = prev.order.filter((id) => id !== drag.id);
        const index = next.indexOf(targetId);
        next.splice(index < 0 ? next.length : index, 0, drag.id);
        return { ...prev, order: next };
      });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [setLayout, tableRef]);

  return { startColDrag, justDraggedRef, ghostRef };
}
