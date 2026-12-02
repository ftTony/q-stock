"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useQueries } from "@tanstack/react-query";
import { useRouter } from "@/i18n/routing";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import { fetchJson } from "@/lib/query/fetch-json";
import { useMounted } from "@/hooks/use-mounted";
import { useDeferredReady } from "@/hooks/use-deferred-ready";
import {
  useAddWatchlistItem,
  useRemoveWatchlistItem,
  useWatchlist,
} from "@/hooks/query/use-watchlist";
import {
  isLatinOnlyName,
  preferChineseNames,
  seededDisplayName,
} from "@/lib/market-names";
import {
  EMPTY_WATCHED,
  SEARCH_MARKETS,
  SearchGlyph,
  SearchSpinner,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";
import { GlobalSymbolSearchResults } from "@/components/layout/global-symbol-search-results";
import { GlobalSymbolSearchMobileSheet } from "@/components/layout/global-symbol-search-mobile-sheet";

type Props = {
  className?: string;
  /**
   * H5 symbol quote bar: icon opens a full-screen search sheet.
   * Desktop / topbar keep the inline field + portaled dropdown.
   */
  compactOnMobile?: boolean;
};

type DropdownPos = { top: number; left: number; width: number };

/**
 * Compact topbar search — fans out across markets.
 * H5 quote bar uses a full-screen sheet; desktop keeps a portaled dropdown.
 */
export function GlobalSymbolSearch({
  className = "",
  compactOnMobile = false,
}: Props) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const { data: session } = useSession();
  const loginModal = useLoginModalOptional();
  const signedIn = Boolean(session?.user);
  const watchlistReady = useDeferredReady(2400, signedIn);
  const watchlistQuery = useWatchlist({
    enabled: signedIn && watchlistReady,
  });
  const addWatch = useAddWatchlistItem();
  const removeWatch = useRemoveWatchlistItem();
  const mounted = useMounted();
  const listReactId = useId();
  const listId = mounted ? listReactId : undefined;
  const wrapRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLLabelElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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

  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<DropdownPos | null>(null);
  const [compactOpen, setCompactOpen] = useState(false);
  const [watchPendingKey, setWatchPendingKey] = useState<string | null>(null);

  const trimmed = q.trim();

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(trimmed), 220);
    return () => window.clearTimeout(id);
  }, [trimmed]);

  const queries = useQueries({
    queries: SEARCH_MARKETS.map((assetType) => ({
      queryKey: ["search", "global", debounced, assetType, locale] as const,
      enabled: debounced.length > 0,
      staleTime: 30_000,
      queryFn: () =>
        fetchJson<{ results: SearchHit[] }>(
          `/api/search?q=${encodeURIComponent(debounced)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}`,
        ),
    })),
  });

  const results = useMemo(() => {
    const seen = new Set<string>();
    const out: SearchHit[] = [];
    for (const qy of queries) {
      for (const r of qy.data?.results ?? []) {
        const key = `${r.assetType}:${r.symbol}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const desc = (r.description ?? "").trim();
        const compact = desc.replace(/\s+/g, "").toUpperCase();
        const sym = r.symbol.trim().toUpperCase();
        const thin =
          !desc ||
          desc.toUpperCase() === sym ||
          compact === `${sym}(LONGBRIDGE)` ||
          compact === `${sym}(FUTU)` ||
          /\((Longbridge|Futu|HK|Binance|OKX)\)$/i.test(desc);
        const wantZh = preferChineseNames(locale);
        const seeded = seededDisplayName(r.symbol, r.assetType, locale);
        const useSeed =
          Boolean(seeded) &&
          ((wantZh && seeded && !isLatinOnlyName(seeded)) ||
            thin ||
            (wantZh && isLatinOnlyName(desc)));
        out.push(useSeed && seeded ? { ...r, description: seeded } : r);
        if (out.length >= 24) return out;
      }
    }
    return out;
  }, [queries, locale]);

  const awaitingDebounce = trimmed.length > 0 && trimmed !== debounced;
  const fetching = queries.some((qy) => qy.isFetching) && debounced.length > 0;
  const busy = awaitingDebounce || fetching;
  const showSkeleton = busy && results.length === 0;
  const refreshing = fetching && results.length > 0;
  const showList = open && trimmed.length > 0;
  /** Desktop dropdown only — H5 sheet owns its own list. */
  const showDesktopList = showList && !compactOnMobile;

  const watchedKeys = useMemo(() => {
    if (!signedIn) return EMPTY_WATCHED;
    return new Set(
      (watchlistQuery.data?.items ?? []).map(
        (i) => `${i.assetType}:${i.symbol}`,
      ),
    );
  }, [signedIn, watchlistQuery.data]);

  const resultLabels = {
    searching: msg("globalSearchSearching", "loading"),
    empty: msg("globalSearchEmpty", "loading"),
    updating: msg("globalSearchUpdating", "loading"),
    watchAdd: msg("watchlistAdd", "watchAdded"),
    watchIn: msg("watchlistIn", "watchAdded"),
  };

  async function toggleWatch(r: SearchHit) {
    if (!signedIn) {
      loginModal?.openLogin();
      return;
    }
    const key = `${r.assetType}:${r.symbol}`;
    if (watchPendingKey) return;
    setWatchPendingKey(key);
    try {
      if (watchedKeys.has(key)) {
        await removeWatch.mutateAsync({
          symbol: r.symbol,
          assetType: r.assetType,
        });
      } else {
        await addWatch.mutateAsync({
          symbol: r.symbol,
          assetType: r.assetType,
        });
      }
    } catch {
      /* watchlist refetch surfaces errors */
    } finally {
      setWatchPendingKey(null);
    }
  }

  const syncPos = useCallback(() => {
    const el = fieldRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      top: Math.round(r.bottom + 4),
      left: Math.round(r.left),
      width: Math.round(Math.max(r.width, 280)),
    });
  }, []);

  useLayoutEffect(() => {
    if (!showDesktopList) {
      setPos(null);
      return;
    }
    syncPos();
  }, [showDesktopList, syncPos, q]);

  useEffect(() => {
    if (!showDesktopList) return;
    const onWin = () => syncPos();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [showDesktopList, syncPos]);

  useEffect(() => {
    setActive(0);
  }, [results]);

  const closeCompact = useCallback(() => {
    setCompactOpen(false);
    setOpen(false);
    setQ("");
  }, []);

  function openCompact() {
    setCompactOpen(true);
    setOpen(true);
  }

  useEffect(() => {
    if (compactOnMobile) return;
    function onDoc(e: MouseEvent) {
      const node = e.target as Node;
      if (wrapRef.current?.contains(node) || menuRef.current?.contains(node)) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [compactOnMobile]);

  function go(assetType: SearchHit["assetType"], symbol: string) {
    setQ("");
    setOpen(false);
    if (compactOnMobile) setCompactOpen(false);
    router.push(`/symbol/${assetType}/${encodeURIComponent(symbol)}`);
  }

  function onEnterSelect() {
    if (busy && results.length === 0) return;
    const hit = results[active] ?? results[0];
    if (hit) go(hit.assetType, hit.symbol);
  }

  const positionedDesktopList =
    mounted && showDesktopList && pos
      ? createPortal(
          <div
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            className="fixed z-[90]"
          >
            <GlobalSymbolSearchResults
              listRef={menuRef}
              listId={listId}
              results={results}
              active={active}
              busy={busy}
              showSkeleton={showSkeleton}
              refreshing={refreshing}
              watchedKeys={watchedKeys}
              watchPendingKey={watchPendingKey}
              labels={resultLabels}
              onActiveChange={setActive}
              onSelect={(r) => go(r.assetType, r.symbol)}
              onToggleWatch={(r) => void toggleWatch(r)}
              dense
              className="qt-portal-shell max-h-64 overflow-auto rounded-none border border-[var(--aw-hairline,var(--border))] !bg-[var(--aw-canvas,var(--panel))] shadow-lg qt-scroll"
            />
          </div>,
          document.body,
        )
      : null;

  const field = (
    <label
      ref={fieldRef}
      className="relative flex h-7 w-[12.5rem] items-center sm:w-[14rem] lg:w-[16rem]"
    >
      <span className="sr-only">
        {msg("globalSearchLabel", "globalSearchPlaceholder")}
      </span>
      <span className="pointer-events-none absolute left-2 text-[var(--muted)]">
        <SearchGlyph className="h-3.5 w-3.5" />
      </span>
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) =>
              Math.min(i + 1, Math.max(0, results.length - 1)),
            );
            return;
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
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
        aria-busy={busy || undefined}
        aria-expanded={showDesktopList}
        aria-controls={listId}
        aria-autocomplete="list"
        className="h-7 w-full rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] pl-7 pr-8 text-[12px] leading-none tracking-[-0.1px] text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--brand)]/40 focus:bg-[var(--aw-canvas,var(--panel))]"
      />
      {busy ? (
        <span className="pointer-events-none absolute right-2 inline-flex items-center">
          <SearchSpinner />
        </span>
      ) : null}
    </label>
  );

  if (compactOnMobile) {
    return (
      <>
        <div ref={wrapRef} className={`flex min-w-0 items-center ${className}`}>
          <button
            type="button"
            aria-label={msg("globalSearchLabel", "globalSearchPlaceholder")}
            title={msg("globalSearchLabel", "globalSearchPlaceholder")}
            onClick={openCompact}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
          >
            <SearchGlyph className="h-4 w-4" />
          </button>
        </div>
        {mounted ? (
          <GlobalSymbolSearchMobileSheet
            open={compactOpen}
            q={q}
            onQChange={(value) => {
              setQ(value);
              setOpen(true);
            }}
            onClose={closeCompact}
            results={results}
            active={active}
            onActiveChange={setActive}
            busy={busy}
            showSkeleton={showSkeleton}
            refreshing={refreshing}
            showList={showList}
            watchedKeys={watchedKeys}
            watchPendingKey={watchPendingKey}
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
            onToggleWatch={(r) => void toggleWatch(r)}
            onEnterSelect={onEnterSelect}
          />
        ) : null}
      </>
    );
  }

  return (
    <div ref={wrapRef} className={`flex min-w-0 items-center ${className}`}>
      {field}
      {positionedDesktopList}
    </div>
  );
}
