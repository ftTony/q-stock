"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  SearchGlyph,
  SearchSpinner,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";
import { GlobalSymbolSearchResults } from "@/components/layout/global-symbol-search-results";
import { useSearchListQuotes } from "@/hooks/query/use-search-list-quotes";

type Props = {
  open: boolean;
  q: string;
  onQChange: (value: string) => void;
  onClose: () => void;
  results: SearchHit[];
  active: number;
  onActiveChange: (index: number) => void;
  busy: boolean;
  showSkeleton: boolean;
  refreshing: boolean;
  showList: boolean;
  watchedKeys: ReadonlySet<string>;
  watchPendingKey: string | null;
  labels: {
    searchLabel: string;
    placeholder: string;
    close: string;
    searching: string;
    empty: string;
    updating: string;
    watchAdd: string;
    watchIn: string;
  };
  listId?: string;
  onSelect: (hit: SearchHit) => void;
  onToggleWatch: (hit: SearchHit) => void;
  onEnterSelect: () => void;
};

/**
 * H5 full-screen search — quote-bar icon opens this portal.
 * Input + cancel stay in a sticky header; results scroll under the keyboard.
 */
export function GlobalSymbolSearchMobileSheet({
  open,
  q,
  onQChange,
  onClose,
  results,
  active,
  onActiveChange,
  busy,
  showSkeleton,
  refreshing,
  showList,
  watchedKeys,
  watchPendingKey,
  labels,
  listId,
  onSelect,
  onToggleWatch,
  onEnterSelect,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listQuotes = useSearchListQuotes(results, open && showList);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(id);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.searchLabel}
      className="qt-portal-shell fixed inset-0 z-[90] flex flex-col bg-[var(--aw-canvas,var(--panel))]"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button
          type="button"
          aria-label={labels.close}
          onClick={onClose}
          className="inline-flex h-9 shrink-0 items-center px-2 text-[14px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
        >
          {labels.close}
        </button>
        <label className="relative flex min-w-0 flex-1 items-center">
          <span className="sr-only">{labels.searchLabel}</span>
          <span className="pointer-events-none absolute left-2.5 text-[var(--muted)]">
            <SearchGlyph className="h-4 w-4" />
          </span>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => onQChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
                return;
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                onActiveChange(
                  Math.min(active + 1, Math.max(0, results.length - 1)),
                );
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                onActiveChange(Math.max(0, active - 1));
                return;
              }
              if (e.key === "Enter") {
                e.preventDefault();
                onEnterSelect();
              }
            }}
            placeholder={labels.placeholder}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            role="combobox"
            aria-busy={busy || undefined}
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            className="h-9 w-full rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] pl-9 pr-9 text-[15px] leading-none tracking-[-0.1px] text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--brand)]/40 focus:bg-[var(--aw-canvas,var(--panel))]"
          />
          {busy ? (
            <span className="pointer-events-none absolute right-2.5 inline-flex items-center">
              <SearchSpinner />
            </span>
          ) : null}
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain qt-scroll pb-[env(safe-area-inset-bottom)]">
        {showList ? (
          <GlobalSymbolSearchResults
            results={results}
            active={active}
            busy={busy}
            showSkeleton={showSkeleton}
            refreshing={refreshing}
            watchedKeys={watchedKeys}
            watchPendingKey={watchPendingKey}
            quotesByKey={listQuotes}
            labels={{
              searching: labels.searching,
              empty: labels.empty,
              updating: labels.updating,
              watchAdd: labels.watchAdd,
              watchIn: labels.watchIn,
            }}
            onActiveChange={onActiveChange}
            onSelect={onSelect}
            onToggleWatch={onToggleWatch}
            listId={listId}
            dense={false}
            className="min-h-full"
          />
        ) : (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--muted)]">
            {labels.placeholder}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
