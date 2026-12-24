"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { hotSearchHits } from "@/components/layout/global-symbol-search-hot";
import { GlobalSymbolSearchPalettePreview } from "@/components/layout/global-symbol-search-palette-preview";
import { GlobalSymbolSearchResults } from "@/components/layout/global-symbol-search-results";
import {
  SearchGlyph,
  SearchSpinner,
} from "@/components/layout/global-symbol-search-shared";
import {
  searchMarketFilters,
  useGlobalSymbolSearch,
  type SearchMarketFilter,
} from "@/hooks/use-global-symbol-search";
import { useSearchListQuotes } from "@/hooks/query/use-search-list-quotes";
import { useMounted } from "@/hooks/use-mounted";
import { formatChordLabel } from "@/lib/shortcuts/chord";
import { readEffectiveKeymap } from "@/lib/shortcuts/storage";
import { warmSymbolNav } from "@/lib/symbol/warm-symbol-nav";

type Props = {
  open: boolean;
  onClose: () => void;
};

function marketTabLabel(
  id: SearchMarketFilter,
  t: (key: string) => string,
): string {
  if (id === "all") return t("globalSearchMarketAll");
  if (id === "stock") return t("globalSearchMarketUs");
  if (id === "hk") return t("globalSearchMarketHk");
  if (id === "cn") return t("globalSearchMarketCn");
  return t("globalSearchMarketCrypto");
}

/** Desktop command-palette search — sharp chrome, split list + preview. */
export function GlobalSymbolSearchPalette({ open, onClose }: Props) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const mounted = useMounted();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useGlobalSymbolSearch(open);

  const searchChord = formatChordLabel(
    readEffectiveKeymap().search ?? "mod+k",
    typeof navigator !== "undefined" &&
      /Mac|iPhone|iPad/.test(navigator.platform),
  );

  const hotHits = useMemo(
    () => hotSearchHits(search.market, locale),
    [search.market, locale],
  );
  const showingHot = search.trimmed.length === 0;
  const listHits = showingHot ? hotHits : search.results;
  const listQuotes = useSearchListQuotes(listHits, open);

  useEffect(() => {
    search.setActive((i) =>
      Math.min(i, Math.max(0, listHits.length - 1)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clamp when list shrinks
  }, [listHits.length]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tFocus = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(tFocus);
    };
  }, [open]);

  function msg(
    key:
      | "globalSearchLabel"
      | "globalSearchEmpty"
      | "globalSearchSearching"
      | "globalSearchUpdating"
      | "watchlistAdd"
      | "watchlistIn",
    fallbackKey: "globalSearchPlaceholder" | "loading" | "watchAdded",
  ) {
    return t.has(key) ? t(key) : t(fallbackKey);
  }

  const resultLabels = {
    searching: msg("globalSearchSearching", "loading"),
    empty: msg("globalSearchEmpty", "loading"),
    updating: msg("globalSearchUpdating", "loading"),
    watchAdd: msg("watchlistAdd", "watchAdded"),
    watchIn: msg("watchlistIn", "watchAdded"),
  };

  function go(assetType: string, symbol: string) {
    const href = warmSymbolNav(router, queryClient, assetType, symbol, {
      chartChunk: true,
    });
    onClose();
    router.push(href);
  }

  function onEnterSelect() {
    if (!showingHot && search.busy && listHits.length === 0) return;
    const hit = listHits[search.active] ?? listHits[0];
    if (hit) go(hit.assetType, hit.symbol);
  }

  const activeHit =
    listHits[search.active] ?? (listHits.length ? listHits[0] : null);

  const warmKey = activeHit
    ? `${activeHit.assetType}:${activeHit.symbol}`
    : "";
  useEffect(() => {
    if (!open || !activeHit) return;
    warmSymbolNav(
      router,
      queryClient,
      activeHit.assetType,
      activeHit.symbol,
      { chartChunk: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- warmKey identifies the hit
  }, [open, warmKey, router, queryClient]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        aria-label={t("close")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={msg("globalSearchLabel", "globalSearchPlaceholder")}
        className="settings-ui relative z-10 flex max-h-[min(78dvh,34rem)] w-full max-w-[40rem] flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_16px_48px_rgba(15,23,42,0.18)]"
      >
        <div className="shrink-0 border-b border-[var(--aw-hairline,var(--border))] px-3 pt-3 sm:px-4">
          <label className="relative flex h-9 items-center">
            <span className="pointer-events-none absolute left-2.5 text-[var(--muted)]">
              <SearchGlyph className="h-4 w-4" />
            </span>
            <input
              ref={inputRef}
              value={search.q}
              onChange={(e) => search.setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  onClose();
                  return;
                }
                if (e.key === "Tab") {
                  e.preventDefault();
                  search.cycleMarket(e.shiftKey ? -1 : 1);
                  return;
                }
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  e.stopPropagation();
                  const max = Math.max(0, listHits.length - 1);
                  search.setActive((i) => Math.min(i + 1, max));
                  return;
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  e.stopPropagation();
                  search.setActive((i) => Math.max(0, i - 1));
                  return;
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  onEnterSelect();
                }
              }}
              placeholder={t("globalSearchPlaceholder")}
              autoComplete="off"
              spellCheck={false}
              role="combobox"
              aria-expanded={search.trimmed.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              className="h-9 w-full rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] pl-9 pr-20 text-[13px] text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--brand)]/40 focus:bg-[var(--aw-canvas,var(--panel))]"
            />
            <span className="pointer-events-none absolute right-2 inline-flex items-center gap-1.5">
              {search.busy ? <SearchSpinner /> : null}
              <kbd className="hidden border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-1.5 py-0.5 text-[10px] tabular-nums text-[var(--muted)] sm:inline">
                {searchChord}
              </kbd>
            </span>
          </label>

          <div
            className="flex gap-0 overflow-x-auto qt-scroll pt-2"
            role="tablist"
            aria-label={t("globalSearchRegion")}
          >
            {searchMarketFilters().map((id) => {
              const active = search.market === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => search.setMarket(id)}
                  className={`relative shrink-0 px-2.5 py-2 text-[12px] transition ${
                    active
                      ? "font-semibold text-[var(--foreground)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {marketTabLabel(id, t)}
                  {active ? (
                    <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[var(--brand)]" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="min-h-0 min-w-0 w-[min(100%,19.5rem)] shrink overflow-y-auto qt-scroll sm:w-[19.5rem]">
            {showingHot ? (
              <div>
                <p className="sticky top-0 z-[1] border-b border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-3 py-1.5 text-[11px] font-medium tracking-tight text-[var(--muted)]">
                  {t.has("globalSearchHotTitle")
                    ? t("globalSearchHotTitle")
                    : t("globalSearchPaletteHint")}
                </p>
                <GlobalSymbolSearchResults
                  listId={listId}
                  results={hotHits}
                  active={search.active}
                  busy={false}
                  showSkeleton={false}
                  refreshing={false}
                  watchedKeys={search.watchedKeys}
                  watchPendingKey={search.watchPendingKey}
                  quotesByKey={listQuotes}
                  labels={resultLabels}
                  onActiveChange={search.setActive}
                  onSelect={(r) => go(r.assetType, r.symbol)}
                  onToggleWatch={(r) => void search.toggleWatch(r)}
                  dense
                  className="min-h-0"
                />
              </div>
            ) : (
              <GlobalSymbolSearchResults
                listId={listId}
                results={search.results}
                active={search.active}
                busy={search.busy}
                showSkeleton={search.showSkeleton}
                refreshing={search.refreshing}
                watchedKeys={search.watchedKeys}
                watchPendingKey={search.watchPendingKey}
                quotesByKey={listQuotes}
                labels={resultLabels}
                onActiveChange={search.setActive}
                onSelect={(r) => go(r.assetType, r.symbol)}
                onToggleWatch={(r) => void search.toggleWatch(r)}
                dense
                className="min-h-full"
              />
            )}
          </div>
          <aside className="hidden min-w-0 flex-1 border-l border-[color-mix(in_srgb,var(--aw-hairline,var(--border))_55%,transparent)] bg-[var(--panel)] sm:block">
            <GlobalSymbolSearchPalettePreview
              hit={activeHit}
              emptyHint={t("globalSearchPreviewEmpty")}
              openLabel={t("globalSearchOpenSymbol")}
              marketLabel={
                activeHit
                  ? marketTabLabel(
                      activeHit.assetType === "stock" ||
                        activeHit.assetType === "hk" ||
                        activeHit.assetType === "cn" ||
                        activeHit.assetType === "crypto"
                        ? activeHit.assetType
                        : "all",
                      t,
                    )
                  : ""
              }
              onOpen={() => {
                if (activeHit) go(activeHit.assetType, activeHit.symbol);
              }}
            />
          </aside>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-[var(--aw-hairline,var(--border))] px-3 py-1.5 text-[10px] text-[var(--muted)] sm:px-4">
          <span className="inline-flex items-center gap-1">
            <kbd className="border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] px-1 py-px font-mono text-[var(--foreground)]/70">
              ↑↓
            </kbd>
            {t("globalSearchHintNav")}
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] px-1 py-px font-mono text-[var(--foreground)]/70">
              Enter
            </kbd>
            {t("globalSearchHintOpen")}
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] px-1 py-px font-mono text-[var(--foreground)]/70">
              Tab
            </kbd>
            {t("globalSearchHintMarket")}
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] px-1 py-px font-mono text-[var(--foreground)]/70">
              Esc
            </kbd>
            {t("globalSearchHintClose")}
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
