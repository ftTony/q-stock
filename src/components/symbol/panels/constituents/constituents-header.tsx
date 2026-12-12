"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import type { SortDir } from "./constituents-model";

/** Minimal column shape shared by the constituents and screener tables. */
export type HeaderColumn<TKey extends string = string> = {
  id: string;
  key: TKey | null;
  label: string;
};

function SortIcon({ dir }: { dir: SortDir | null }) {
  return (
    <svg
      width="7"
      height="9"
      viewBox="0 0 7 9"
      fill="currentColor"
      className="ml-0.5 inline-block shrink-0 align-middle"
      aria-hidden="true"
    >
      <path d="M3.5 0 7 3.4 0 3.4Z" opacity={dir === "desc" ? 0.25 : 1} />
      <path d="M3.5 9 0 5.6 7 5.6Z" opacity={dir === "asc" ? 0.25 : 1} />
    </svg>
  );
}

export type HeaderCellProps<TKey extends string = string> = {
  col: HeaderColumn<TKey>;
  index: number;
  firstColId: string;
  sticky: boolean;
  active: boolean;
  sortDir: SortDir;
  onToggleSort: (key: TKey) => void;
  onStartResize: (event: ReactPointerEvent<HTMLSpanElement>, id: string) => void;
  onResizeHover: (id: string | null) => void;
  onStartDrag: (
    event: ReactPointerEvent<HTMLTableCellElement>,
    col: HeaderColumn<TKey>,
  ) => void;
  hint: string;
};

/**
 * Table header cell. Column reordering uses Pointer Events (see onStartDrag)
 * instead of native HTML5 DnD, so buttons/text never swallow the gesture and
 * no third-party drag library is needed.
 */
export function HeaderCell<TKey extends string = string>({
  col,
  index,
  firstColId,
  sticky,
  active,
  sortDir,
  onToggleSort,
  onStartResize,
  onResizeHover,
  onStartDrag,
  hint,
}: HeaderCellProps<TKey>) {
  return (
    <th
      data-col-id={col.id}
      data-resize-col={col.id}
      onPointerDown={(event) => onStartDrag(event, col)}
      aria-sort={
        active
          ? sortDir === "desc"
            ? "descending"
            : "ascending"
          : "none"
      }
      className={`relative sticky top-0 cursor-grab touch-none whitespace-nowrap border-b border-[var(--border)]/70 bg-[var(--panel)] px-2 py-2 font-medium ${sticky ? "z-30" : "z-20"}`}
      style={{
        width: `var(--cw-${col.id})`,
        left:
          index === 0
            ? 0
            : index === 1
              ? `var(--cw-${firstColId})`
              : undefined,
      }}
    >
      {col.key ? (
        <button
          type="button"
          className={`inline-flex max-w-full select-none items-center font-medium ${
            active ? "text-[var(--foreground)]" : ""
          }`}
          onClick={() => onToggleSort(col.key!)}
        >
          <span className="truncate">{col.label}</span>
          <SortIcon dir={active ? sortDir : null} />
        </button>
      ) : (
        <span className="block select-none truncate">{col.label}</span>
      )}
      <span
        role="separator"
        aria-orientation="vertical"
        title={hint}
        onPointerDown={(event) => onStartResize(event, col.id)}
        onPointerEnter={() => onResizeHover(col.id)}
        onPointerLeave={() => onResizeHover(null)}
        onClick={(event) => event.stopPropagation()}
        className="group/resize absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none"
      >
        <span className="absolute right-0 top-0 h-full w-px bg-transparent group-hover/resize:bg-[var(--aw-primary,var(--brand-text))]" />
      </span>
    </th>
  );
}
