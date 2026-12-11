"use client";

import { useCallback, useEffect, useId, useState } from "react";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { SearchGlyph } from "@/components/layout/global-symbol-search-shared";
import {
  prefetchGlobalSymbolSearchMobileSheet,
  prefetchGlobalSymbolSearchPalette,
} from "@/components/layout/shell-ui-prefetch";
import { useGlobalSymbolSearch } from "@/hooks/use-global-symbol-search";
import { useMounted } from "@/hooks/use-mounted";
import { formatChordLabel } from "@/lib/shortcuts/chord";
import { readEffectiveKeymap } from "@/lib/shortcuts/storage";
import { warmSymbolNav } from "@/lib/symbol/warm-symbol-nav";
import { useGlobalSearchStore } from "@/stores/global-search-store";

const GlobalSymbolSearchMobileSheet = dynamic(
  () =>
    prefetchGlobalSymbolSearchMobileSheet().then((m) => ({
      default: m.GlobalSymbolSearchMobileSheet,
    })),
  { ssr: false },
);

type Props = {
  className?: string;
  /**
   * H5 symbol quote bar: icon opens a full-screen search sheet.
   * Desktop topbar opens the command-palette via store.
   */
  compactOnMobile?: boolean;
};

/**
 * Topbar search entry.
 * Desktop → palette modal; H5 quote bar → full-screen sheet.
 */
export function GlobalSymbolSearch({
  className = "",
  compactOnMobile = false,
}: Props) {
  const t = useTranslations("common");
  const router = useRouter();
  const queryClient = useQueryClient();
  const mounted = useMounted();
  const listReactId = useId();
  const listId = mounted ? listReactId : undefined;
  const openSearch = useGlobalSearchStore((s) => s.openSearch);

  const [compactOpen, setCompactOpen] = useState(false);
  const [sheetReady, setSheetReady] = useState(false);
  const search = useGlobalSymbolSearch(compactOnMobile && compactOpen);

  useEffect(() => {
    if (compactOpen) setSheetReady(true);
  }, [compactOpen]);

  const isMac =
    mounted &&
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.platform);
  const searchChord = formatChordLabel(
    readEffectiveKeymap().search ?? "mod+k",
    isMac,
  );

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

  const closeCompact = useCallback(() => {
    setCompactOpen(false);
  }, []);

  function go(assetType: string, symbol: string) {
    const href = warmSymbolNav(router, queryClient, assetType, symbol, {
      chartChunk: true,
    });
    setCompactOpen(false);
    router.push(href);
  }

  function onEnterSelect() {
    if (search.busy && search.results.length === 0) return;
    const hit = search.results[search.active] ?? search.results[0];
    if (hit) go(hit.assetType, hit.symbol);
  }

  useEffect(() => {
    if (!compactOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeCompact();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compactOpen, closeCompact]);

  if (compactOnMobile) {
    return (
      <>
        <div className={`flex min-w-0 items-center ${className}`}>
          <button
            type="button"
            aria-label={msg("globalSearchLabel", "globalSearchPlaceholder")}
            title={msg("globalSearchLabel", "globalSearchPlaceholder")}
            onMouseEnter={() => {
              void prefetchGlobalSymbolSearchMobileSheet();
            }}
            onFocus={() => {
              void prefetchGlobalSymbolSearchMobileSheet();
            }}
            onClick={() => setCompactOpen(true)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
          >
            <SearchGlyph className="h-4 w-4" />
          </button>
        </div>
        {mounted && sheetReady ? (
          <GlobalSymbolSearchMobileSheet
            open={compactOpen}
            q={search.q}
            onQChange={search.setQ}
            onClose={closeCompact}
            results={search.results}
            active={search.active}
            onActiveChange={search.setActive}
            busy={search.busy}
            showSkeleton={search.showSkeleton}
            refreshing={search.refreshing}
            showList={compactOpen && search.trimmed.length > 0}
            watchedKeys={search.watchedKeys}
            watchPendingKey={search.watchPendingKey}
            labels={{
              searchLabel: msg("globalSearchLabel", "globalSearchPlaceholder"),
              placeholder: t.has("globalSearchPlaceholderShort")
                ? t("globalSearchPlaceholderShort")
                : t("globalSearchPlaceholder"),
              close: t("close"),
              ...resultLabels,
            }}
            listId={listId}
            onSelect={(r) => go(r.assetType, r.symbol)}
            onToggleWatch={(r) => void search.toggleWatch(r)}
            onEnterSelect={onEnterSelect}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className={`flex min-w-0 items-center ${className}`}>
      <button
        type="button"
        onMouseEnter={() => {
          void prefetchGlobalSymbolSearchPalette();
        }}
        onFocus={() => {
          void prefetchGlobalSymbolSearchPalette();
        }}
        onClick={() => openSearch()}
        aria-label={msg("globalSearchLabel", "globalSearchPlaceholder")}
        title={`${msg("globalSearchLabel", "globalSearchPlaceholder")} (${searchChord})`}
        className="relative flex h-7 w-[12.5rem] items-center rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] pl-7 pr-14 text-left text-[12px] leading-none tracking-[-0.1px] text-[var(--muted)] transition hover:border-[var(--brand)]/35 hover:bg-[var(--aw-canvas,var(--panel))] hover:text-[var(--foreground)] sm:w-[14rem] lg:w-[16rem]"
      >
        <span className="pointer-events-none absolute left-2 text-[var(--muted)]">
          <SearchGlyph className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 truncate">
          {t.has("globalSearchPlaceholderShort")
            ? t("globalSearchPlaceholderShort")
            : t("globalSearchPlaceholder")}
        </span>
        <kbd className="pointer-events-none absolute right-1.5 border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-1 py-px text-[9px] tabular-nums text-[var(--muted)]">
          {searchChord}
        </kbd>
      </button>
    </div>
  );
}
