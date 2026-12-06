"use client";

import type { Ref } from "react";
import { useLocale } from "next-intl";
import { InlineLoading } from "@/components/ui/panel-skeleton";
import { IconHeart } from "@/components/ui/icon-heart";
import {
  MarketBadge,
  SearchResultSkeleton,
  SearchSpinner,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";
import type { SearchListQuote } from "@/hooks/query/use-search-list-quotes";
import { formatPrice } from "@/lib/format-number";

type Props = {
  results: SearchHit[];
  active: number;
  busy: boolean;
  showSkeleton: boolean;
  refreshing: boolean;
  watchedKeys: ReadonlySet<string>;
  watchPendingKey: string | null;
  /** Optional live quotes for list rows (palette). */
  quotesByKey?: ReadonlyMap<string, SearchListQuote>;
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
  quotesByKey,
  labels,
  onActiveChange,
  onSelect,
  onToggleWatch,
  dense = false,
  listId,
  listRef,
  className = "",
}: Props) {
  const locale = useLocale();
  /** Identity | price | pct — price & change as two columns. */
  const rowGrid = dense
    ? "grid-cols-[auto_minmax(0,1fr)_4.25rem_3.5rem] gap-x-2 py-[6px] pl-3 pr-8"
    : "grid-cols-[auto_minmax(0,1fr)_4.75rem_3.75rem] gap-x-2.5 py-2 pl-4 pr-10";
  const heartBox = dense ? "h-6 w-6 right-0.5" : "h-7 w-7 right-1.5";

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
            dense
              ? "py-3 text-[11px] leading-relaxed"
              : "py-8 text-center text-[13px]"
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
              const quoteKey = `${r.assetType}:${r.symbol.toUpperCase()}`;
              const inWatchlist = watchedKeys.has(watchKey);
              const watchPending = watchPendingKey === watchKey;
              const q = quotesByKey?.get(quoteKey);
              const up = (q?.percentChange ?? 0) >= 0;
              const tone = q
                ? up
                  ? "text-[var(--up)]"
                  : "text-[var(--down)]"
                : "text-[var(--muted)]";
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
                    className={`grid w-full items-center text-left transition-colors hover:bg-[var(--aw-parchment,var(--surface-2))] data-[active=true]:bg-[var(--brand-soft)] ${rowGrid}`}
                    onMouseMove={() => onActiveChange(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelect(r)}
                  >
                    <MarketBadge assetType={r.assetType} />
                    <span className="min-w-0">
                      <span
                        className={`block truncate font-semibold tabular-nums leading-tight text-[var(--foreground)] ${
                          dense ? "text-[12px]" : "text-[13px]"
                        }`}
                      >
                        {r.symbol}
                      </span>
                      {r.description ? (
                        <span
                          className={`mt-px block truncate leading-snug text-[var(--muted)] ${
                            dense ? "text-[10px]" : "text-[11px]"
                          }`}
                        >
                          {r.description}
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={`truncate text-right tabular-nums font-medium leading-none ${
                        dense ? "text-[11px]" : "text-[12px]"
                      } ${tone}`}
                    >
                      {q
                        ? formatPrice(q.price, q.price >= 1000 ? 2 : 3, {
                            locale,
                          })
                        : "—"}
                    </span>
                    <span
                      className={`truncate text-right tabular-nums leading-none ${
                        dense ? "text-[10px]" : "text-[11px]"
                      } ${tone}`}
                    >
                      {q
                        ? `${up ? "+" : ""}${q.percentChange.toFixed(2)}%`
                        : "—"}
                    </span>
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
                        className={dense ? "h-3 w-3" : "h-3.5 w-3.5"}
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
