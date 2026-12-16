"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import {
  INDICATOR_CATALOG,
  catalogByFamily,
  familiesWithEntries,
  getCatalogEntry,
  isToggleableIndicatorId,
  type IndicatorCatalogEntry,
  type IndicatorFamily,
} from "@/components/charts/indicators/chart-indicator-catalog";
import { SUBGROUP_LABEL_KEY } from "@/components/charts/indicators/chart-indicator-catalog-groups";
import {
  FAMILY_LABEL_KEY,
  matchesQuery,
  navItemClass,
  normalizeQuery,
} from "@/components/charts/indicators/chart-indicator-library-helpers";
import { ChartIndicatorLibraryDetail } from "@/components/charts/indicators/chart-indicator-library-detail";
import { ChartIndicatorLibraryList } from "@/components/charts/indicators/chart-indicator-library-list";
import {
  listIndicatorFavorites,
  pullIndicatorFavoritesFromCloud,
  toggleIndicatorFavorite,
} from "@/components/charts/indicators/chart-indicator-favorites";
import { ChartIndicatorLibraryCustomPane } from "@/components/charts/indicators/chart-indicator-library-custom-pane";
import { listUserChartIndicators } from "@/components/charts/indicators/chart-user-indicator-store";

type Props = {
  open: boolean;
  onClose: () => void;
  flags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
};

type FamilyTab = IndicatorFamily | "favorites" | "custom";

/** Indicator library — reference 3-col layout, App terminal chrome. */
export function ChartIndicatorLibraryPanel({
  open,
  onClose,
  flags,
  onFlagToggle,
}: Props) {
  const t = useTranslations("symbol");
  const families = useMemo(() => familiesWithEntries(), []);
  const [family, setFamily] = useState<FamilyTab>(
    () => families[0] ?? "trend",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [favTick, setFavTick] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  const familyCounts = useMemo(() => {
    const counts: Record<IndicatorFamily, number> = {
      trend: 0,
      momentum: 0,
      volatility: 0,
      volume: 0,
    };
    for (const row of INDICATOR_CATALOG) {
      counts[row.family] += 1;
    }
    return counts;
  }, []);

  const favCount = useMemo(() => {
    void favTick;
    return listIndicatorFavorites().length;
  }, [favTick]);

  const customCount = useMemo(() => {
    void favTick;
    return listUserChartIndicators().length;
  }, [favTick, open]);

  const browsing = useMemo(() => {
    void favTick;
    if (family === "favorites") {
      return listIndicatorFavorites()
        .map((id) => getCatalogEntry(id))
        .filter((row): row is IndicatorCatalogEntry => Boolean(row));
    }
    if (family === "custom") return [];
    return catalogByFamily(family);
  }, [family, favTick]);

  const q = normalizeQuery(query);
  const searching = q.length > 0;
  const customMode = !searching && family === "custom";

  const list = useMemo(() => {
    if (customMode) return [];
    const source = searching ? INDICATOR_CATALOG : browsing;
    if (!searching) return source;
    return source.filter((row) => matchesQuery(row, q, t(row.nameKey)));
  }, [browsing, customMode, q, searching, t]);

  const selected =
    (selectedId && list.find((r) => r.id === selectedId)) || list[0] || null;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const id = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = () => {
      void pullIndicatorFavoritesFromCloud().then(() => {
        if (!cancelled) setFavTick((n) => n + 1);
      });
    };
    // Don't contend with library first paint / chunk hydrate.
    const ric = window.requestIdleCallback?.(run, { timeout: 1200 });
    const tid =
      ric == null ? window.setTimeout(run, 0) : undefined;
    return () => {
      cancelled = true;
      if (ric != null) window.cancelIdleCallback?.(ric);
      if (tid != null) window.clearTimeout(tid);
    };
  }, [open]);

  useEffect(() => {
    const nextId = list.some((r) => r.id === selectedId)
      ? selectedId
      : (list[0]?.id ?? null);
    if (nextId !== selectedId) setSelectedId(nextId);
  }, [list, selectedId]);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [selected?.id]);

  function applyToggle(row: IndicatorCatalogEntry | null) {
    if (!row || row.alwaysOn || row.comingSoon) return;
    if (!isToggleableIndicatorId(row.id)) return;
    onFlagToggle(row.id);
  }

  function bumpFavorite(id: string) {
    toggleIndicatorFavorite(id);
    setFavTick((n) => n + 1);
  }

  const bumpCustomCount = useCallback(() => {
    setFavTick((n) => n + 1);
  }, []);

  function moveSelection(delta: number) {
    if (list.length === 0) return;
    const idx = selected
      ? Math.max(0, list.findIndex((r) => r.id === selected.id))
      : 0;
    const next = Math.min(list.length - 1, Math.max(0, idx + delta));
    setSelectedId(list[next].id);
  }

  function selectFamily(next: FamilyTab) {
    setQuery("");
    setFamily(next);
  }

  function onDialogKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    const typing =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveSelection(1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      moveSelection(-1);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      if (list[0]) setSelectedId(list[0].id);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      if (list.length) setSelectedId(list[list.length - 1].id);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      applyToggle(selected);
      return;
    }
    if (
      !typing &&
      (e.key === "f" || e.key === "F") &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    ) {
      e.preventDefault();
      if (selected) bumpFavorite(selected.id);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      if (query) {
        setQuery("");
        searchRef.current?.focus();
      } else {
        onClose();
      }
      return;
    }
    if (e.key === "/" && !typing) {
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    }
  }

  if (!open) return null;

  const listTitle = searching
    ? t("indicatorLibrarySearchResults")
    : family === "favorites"
      ? t("indicatorLibraryFavorites")
      : family === "custom"
        ? t("indicatorCustomTitle")
        : t(FAMILY_LABEL_KEY[family]);

  return (
    <div className="qt-portal-shell fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        aria-label={t("indicatorLibraryClose")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("indicatorLibraryTitle")}
        data-tour="tutorial-indicator-library"
        tabIndex={-1}
        onKeyDown={onDialogKeyDown}
        className="relative z-10 flex h-[min(72vh,32rem)] w-full max-w-3xl flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_24px_80px_rgba(15,23,42,0.28)] outline-none"
      >
        {/* Align with body: nav | list/search | close — search stays in middle column */}
        <div className="grid shrink-0 grid-cols-[9rem_minmax(0,1fr)_2.5rem] items-center border-b border-[var(--aw-hairline,var(--border))] py-2.5">
          <div className="min-w-0 overflow-hidden px-2.5">
            <h2 className="truncate text-[15px] font-semibold tracking-tight text-[var(--foreground)]">
              {t("indicatorLibraryTitle")}
            </h2>
          </div>
          <div className="min-w-0 px-3">
            <div className="relative w-full max-w-md">
              <svg
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("indicatorLibrarySearchPlaceholder")}
                aria-label={t("indicatorLibrarySearch")}
                className="qt-input h-8 w-full rounded-none py-0 !pl-9 pr-2.5 text-[12px] leading-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-end pr-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
              aria-label={t("indicatorLibraryClose")}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav
            className="flex w-[9rem] shrink-0 flex-col gap-0.5 border-r border-[var(--aw-hairline,var(--border))] py-2"
            aria-label={t("indicatorLibraryFamilies")}
          >
            <p className="px-2.5 pb-1.5 pt-0.5 text-[11px] font-medium tracking-tight text-[var(--muted)]">
              {t("indicatorLibraryNavFamilies")}
            </p>
            <button
              type="button"
              onClick={() => selectFamily("favorites")}
              className={navItemClass(!searching && family === "favorites")}
            >
              <span className="truncate">
                {t("indicatorLibraryFavorites")}
              </span>
              <span className="shrink-0 tabular-nums text-[11px] opacity-70">
                {favCount}
              </span>
            </button>
            {families.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => selectFamily(f)}
                className={navItemClass(!searching && family === f)}
              >
                <span className="truncate">{t(FAMILY_LABEL_KEY[f])}</span>
                <span className="shrink-0 tabular-nums text-[11px] opacity-70">
                  {familyCounts[f]}
                </span>
              </button>
            ))}
            <div className="mx-2 my-1 border-t border-[var(--aw-hairline,var(--border))]" />
            <button
              type="button"
              onClick={() => selectFamily("custom")}
              className={navItemClass(!searching && family === "custom")}
            >
              <span className="truncate">{t("indicatorCustomTitle")}</span>
              <span className="shrink-0 tabular-nums text-[11px] opacity-70">
                {customCount}
              </span>
            </button>
          </nav>

          {customMode ? (
            <ChartIndicatorLibraryCustomPane
              flags={flags}
              onFlagToggle={onFlagToggle}
              onCountChanged={bumpCustomCount}
              onCloseLibrary={onClose}
              t={t}
            />
          ) : (
            <>
              <ChartIndicatorLibraryList
                list={list}
                groupFamily={
                  !searching &&
                  family !== "favorites" &&
                  family !== "custom"
                    ? family
                    : null
                }
                selectedId={selected?.id ?? null}
                flags={flags}
                emptyLabel={
                  searching
                    ? t("indicatorLibrarySearchEmpty")
                    : t("indicatorLibraryEmpty")
                }
                listTitle={listTitle}
                onLabel={t("indicatorLibraryOn")}
                comingSoonLabel={t("indicatorLibraryComingSoon")}
                favoriteLabel={t("indicatorLibraryFavorite")}
                unfavoriteLabel={t("indicatorLibraryUnfavorite")}
                nameOf={(row) => t(row.nameKey)}
                subgroupLabel={(key) => t(SUBGROUP_LABEL_KEY[key])}
                activeItemRef={activeItemRef}
                onSelect={setSelectedId}
                onToggleFavorite={bumpFavorite}
                onActivate={applyToggle}
              />

              <ChartIndicatorLibraryDetail
                selected={selected}
                flags={flags}
                searching={searching}
                t={t}
                tHas={(key) => t.has(key)}
                onToggle={applyToggle}
                onToggleFavorite={bumpFavorite}
              />
            </>
          )}
        </div>

        {/* Footer: shortcut legend */}
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--aw-hairline,var(--border))] px-4 py-2 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="border border-[var(--aw-hairline,var(--border))] px-1 py-px font-mono text-[10px]">
              ↑
            </kbd>
            <kbd className="border border-[var(--aw-hairline,var(--border))] px-1 py-px font-mono text-[10px]">
              ↓
            </kbd>
            <span>{t("indicatorLibraryShortcutBrowse")}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="border border-[var(--aw-hairline,var(--border))] px-1 py-px font-mono text-[10px]">
              Enter
            </kbd>
            <span>{t("indicatorLibraryShortcutAdd")}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="border border-[var(--aw-hairline,var(--border))] px-1 py-px font-mono text-[10px]">
              F
            </kbd>
            <span>{t("indicatorLibraryShortcutFavorite")}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="border border-[var(--aw-hairline,var(--border))] px-1 py-px font-mono text-[10px]">
              /
            </kbd>
            <span>{t("indicatorLibraryShortcutSearch")}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="border border-[var(--aw-hairline,var(--border))] px-1 py-px font-mono text-[10px]">
              Esc
            </kbd>
            <span>{t("indicatorLibraryShortcutClose")}</span>
          </span>
          <span className="ml-auto tabular-nums">
            {t("indicatorLibraryScriptCount", { count: INDICATOR_CATALOG.length })}
          </span>
        </div>
      </div>
    </div>
  );
}
