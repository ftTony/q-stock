"use client";

import type { Ref } from "react";
import { InlineLoading } from "@/components/ui/panel-skeleton";
import { IconHeart } from "@/components/ui/icon-heart";
import {
  marketTag,
  SearchResultSkeleton,
  SearchSpinner,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";

type Props = {
  results: SearchHit[];
  active: number;
  busy: boolean;
  showSkeleton: boolean;
  refreshing: boolean;
  watchedKeys: ReadonlySet<string>;
  watchPendingKey: string | null;
  labels: {
    searching: string;
    empty: string;
    updating: string;
    watchAdd: string;
    watchIn: string;
  };
  onActiveChange: (index: number) => void;
  onSelect: (hit: SearchHit) => void;
  onToggleWatch: (hit: SearchHit) => void;
  /** Desktop dropdown vs sheet body density. */
  dense?: boolean;
  listId?: string;
  listRef?: Ref<HTMLDivElement>;
  className?: string;
};

/** Shared result body for desktop portal dropdown and H5 full-screen sheet. */
export function GlobalSymbolSearchResults({
  results,
  active,
  busy,
  showSkeleton,
  refreshing,
  watchedKeys,
  watchPendingKey,
  labels,
  onActiveChange,
  onSelect,
  onToggleWatch,
  dense = false,
  listId,
  listRef,
  className = "",
}: Props) {
  const rowPad = dense ? "py-1.5 pl-3 pr-9 text-[12px]" : "py-3 pl-4 pr-11 text-[14px]";
  const heartBox = dense ? "h-6 w-6 right-1" : "h-8 w-8 right-2";

  return (
    <div
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label={labels.searching}
      className={className}
    >
      {showSkeleton ? (
        <div>
          <div className="flex items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-2">
            <InlineLoading label={labels.searching} className="text-[11px]" />
          </div>
          <SearchResultSkeleton rows={dense ? 4 : 8} />
        </div>
      ) : results.length === 0 && !busy ? (
        <div
          className={`px-3 text-[var(--muted)] ${
            dense ? "py-3 text-[11px] leading-relaxed" : "py-8 text-center text-[13px]"
          }`}
        >
          {labels.empty}
        </div>
      ) : results.length === 0 ? null : (
        <>
          {refreshing ? (
            <div className="flex items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-1.5">
              <SearchSpinner className="h-3 w-3" />
              <span className="text-[11px] text-[var(--muted)]">
                {labels.updating}
              </span>
            </div>
          ) : null}
          <ul
            className={`py-1 ${refreshing ? "opacity-70 transition-opacity" : ""}`}
          >
            {results.map((r, i) => {
              const watchKey = `${r.assetType}:${r.symbol}`;
              const inWatchlist = watchedKeys.has(watchKey);
              const watchPending = watchPendingKey === watchKey;
              return (
                <li
                  key={watchKey}
                  role="option"
                  aria-selected={i === active}
                  className="group relative"
                >
                  <button
                    type="button"
                    data-active={i === active}
                    className={`flex w-full items-center gap-2 text-left hover:bg-[var(--surface-2)] data-[active=true]:bg-[var(--brand-soft)] ${rowPad}`}
                    onMouseEnter={() => onActiveChange(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelect(r)}
                  >
                    <span className="shrink-0 rounded-none border border-[var(--border)] px-1 py-px text-[10px] font-medium uppercase leading-none tracking-wide text-[var(--muted)]">
                      {marketTag(r.assetType)}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[var(--foreground)]">
                      {r.symbol}
                    </span>
                    {r.description ? (
                      <span className="min-w-0 truncate text-[var(--muted)]">
                        {r.description}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    aria-label={inWatchlist ? labels.watchIn : labels.watchAdd}
                    title={inWatchlist ? labels.watchIn : labels.watchAdd}
                    aria-pressed={inWatchlist || undefined}
                    className={`absolute top-1/2 flex -translate-y-1/2 items-center justify-center rounded-none transition hover:bg-[var(--surface-2)] ${heartBox} ${
                      inWatchlist
                        ? "text-[#e11d48]"
                        : "text-[var(--muted)] opacity-60 group-hover:opacity-100 hover:!text-[#e11d48]"
                    }`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWatch(r);
                    }}
                  >
                    {watchPending ? (
                      <SearchSpinner className="h-3 w-3" />
                    ) : (
                      <IconHeart
                        filled={inWatchlist}
                        className={dense ? "h-3.5 w-3.5" : "h-4 w-4"}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
