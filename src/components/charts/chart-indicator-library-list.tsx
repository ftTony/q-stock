"use client";

import type { RefObject } from "react";
import type { IndicatorCatalogEntry } from "@/components/charts/chart-indicator-catalog";
import { flagOn } from "@/components/charts/chart-indicator-library-helpers";
import { isIndicatorFavorite } from "@/components/charts/chart-indicator-favorites";

type Props = {
  list: readonly IndicatorCatalogEntry[];
  selectedId: string | null;
  flags: Record<string, boolean>;
  emptyLabel: string;
  listTitle: string;
  onLabel: string;
  comingSoonLabel: string;
  favoriteLabel: string;
  unfavoriteLabel: string;
  nameOf: (row: IndicatorCatalogEntry) => string;
  activeItemRef: RefObject<HTMLButtonElement | null>;
  onSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onActivate: (row: IndicatorCatalogEntry) => void;
};

/** Dense middle column — list + inline favorite (no thumbnail cards). */
export function ChartIndicatorLibraryList({
  list,
  selectedId,
  flags,
  emptyLabel,
  listTitle,
  onLabel,
  comingSoonLabel,
  favoriteLabel,
  unfavoriteLabel,
  nameOf,
  activeItemRef,
  onSelect,
  onToggleFavorite,
  onActivate,
}: Props) {
  return (
    <div className="flex min-w-0 flex-1 flex-col border-r border-[var(--aw-hairline,var(--border))]">
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 text-[12px] font-medium text-[var(--muted)]">
        <span className="truncate">{listTitle}</span>
        <span className="shrink-0 tabular-nums">{list.length}</span>
      </div>
      <ul
        className="min-h-0 flex-1 overflow-y-auto qt-scroll"
        role="listbox"
        aria-label={listTitle}
      >
        {list.length === 0 ? (
          <li className="px-3 py-8 text-center text-[12px] text-[var(--muted)]">
            {emptyLabel}
          </li>
        ) : (
          list.map((row) => {
            const on = selectedId === row.id;
            const fav = isIndicatorFavorite(row.id);
            return (
              <li key={row.id} role="option" aria-selected={on}>
                <div
                  className={`flex h-9 w-full items-stretch ${
                    on
                      ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                      : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <button
                    type="button"
                    ref={on ? activeItemRef : undefined}
                    onClick={() => onSelect(row.id)}
                    onDoubleClick={() => onActivate(row)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 text-left text-[12px]"
                  >
                    <span className="truncate">
                      <span className="font-medium tabular-nums">
                        {row.shortLabel}
                      </span>
                      <span className="text-[var(--muted)]">
                        {" "}
                        · {nameOf(row)}
                      </span>
                    </span>
                    {row.comingSoon ? (
                      <span className="shrink-0 text-[11px] text-[var(--muted)]">
                        {comingSoonLabel}
                      </span>
                    ) : flagOn(flags, row.id) || row.alwaysOn ? (
                      <span className="shrink-0 text-[11px] text-[var(--brand-text)]">
                        {onLabel}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className={`inline-flex h-9 w-8 shrink-0 items-center justify-center ${
                      fav
                        ? "text-[#C9920A] hover:text-[#A87A08]"
                        : "text-[var(--muted)] hover:text-[var(--foreground)]"
                    }`}
                    aria-label={fav ? unfavoriteLabel : favoriteLabel}
                    aria-pressed={fav}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(row.id);
                    }}
                  >
                    <svg
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill={fav ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden
                    >
                      <path d="M12 17.3l-6.2 3.5 1.5-7L2 9.2l7.1-.6L12 2l2.9 6.6 7.1.6-5.3 4.6 1.5 7z" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
