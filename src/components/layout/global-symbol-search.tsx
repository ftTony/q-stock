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
import { InlineLoading, Skel } from "@/components/ui/panel-skeleton";
import { IconHeart } from "@/components/ui/icon-heart";
import {
  isLatinOnlyName,
  preferChineseNames,
  seededDisplayName,
} from "@/lib/market-names";
import type { AssetType } from "@/lib/types";

const EMPTY_WATCHED: ReadonlySet<string> = new Set();

const MARKETS: AssetType[] = ["stock", "hk", "cn", "crypto"];

type SearchHit = {
  symbol: string;
  description: string;
  assetType: AssetType;
};

type Props = {
  className?: string;
  /**
   * H5 symbol quote bar: collapse to a tap-to-open icon.
   * The floating field is portaled so it can cover the price row despite
   * the quote bar's overflow-hidden; desktop behaviour is unchanged.
   */
  compactOnMobile?: boolean;
};

type DropdownPos = { top: number; left: number; width: number };

/** Stable short market tags after the name — matches prior quote-bar habit. */
function marketTag(id: AssetType): string {
  if (id === "stock") return "us";
  if (id === "hk") return "hk";
  if (id === "cn") return "cn";
  return "crypto";
}

function SearchSpinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      className={`shrink-0 animate-spin text-[var(--muted)] ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M12 2a10 10 0 0 1 10 10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchResultSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="space-y-0 py-1" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-2 px-3 py-2">
          <Skel className="h-3 w-6 shrink-0" />
          <Skel className="h-3 w-12 shrink-0" />
          <Skel
            className="h-3 flex-1"
            style={{ maxWidth: i % 2 === 0 ? "70%" : "48%" }}
          />
          <Skel className="h-3 w-3 shrink-0" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Compact topbar search — fans out across markets.
 * Dropdown is portaled: workbench topbar uses overflow-hidden + fixed height.
 */
export function GlobalSymbolSearch({
  className = "",
  compactOnMobile = false,
}: Props) {
  /** Shell client messages omit `symbol` — keep copy on `common`. */
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const { data: session } = useSession();
  const loginModal = useLoginModalOptional();
  const signedIn = Boolean(session?.user);
  // Heart state can wait — do not contend with symbol quote/candles on entry.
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
  const compactBtnRef = useRef<HTMLButtonElement>(null);
  const compactFieldRef = useRef<HTMLDivElement>(null);

  /** Survive stale Turbopack JSON bundles that predate newly added keys. */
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
  const [compactTop, setCompactTop] = useState(0);
  const [watchPendingKey, setWatchPendingKey] = useState<string | null>(null);

  const trimmed = q.trim();

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(trimmed), 220);
    return () => window.clearTimeout(id);
  }, [trimmed]);

  const queries = useQueries({
    queries: MARKETS.map((assetType) => ({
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
        out.push(
          useSeed && seeded ? { ...r, description: seeded } : r,
        );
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

  const watchedKeys = useMemo(() => {
    if (!signedIn) return EMPTY_WATCHED;
    return new Set(
      (watchlistQuery.data?.items ?? []).map(
        (i) => `${i.assetType}:${i.symbol}`,
      ),
    );
  }, [signedIn, watchlistQuery.data]);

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
    const el = compactOnMobile
      ? compactFieldRef.current ?? fieldRef.current
      : fieldRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      top: Math.round(r.bottom + 4),
      left: Math.round(r.left),
      width: Math.round(
        compactOnMobile ? r.width : Math.max(r.width, 280),
      ),
    });
  }, [compactOnMobile]);

  useLayoutEffect(() => {
    if (!showList) {
      setPos(null);
      return;
    }
    syncPos();
  }, [showList, syncPos, q]);

  useEffect(() => {
    if (!showList) return;
    const onWin = () => syncPos();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [showList, syncPos]);

  useEffect(() => {
    setActive(0);
  }, [results]);

  /** H5: collapse the floating field back to its icon and clear the query. */
  function closeCompact() {
    setCompactOpen(false);
    setOpen(false);
    setQ("");
  }

  /** H5: float the field over the quote row, aligned to the tapped icon. */
  function openCompact() {
    const rect = compactBtnRef.current?.getBoundingClientRect();
    setCompactTop(rect ? Math.max(0, Math.round(rect.top - 6)) : 0);
    setCompactOpen(true);
    setOpen(false);
  }

  useEffect(() => {
    if (!compactOpen) return;
    const id = window.setTimeout(() => fieldRef.current?.querySelector("input")?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [compactOpen]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const node = e.target as Node;
      if (
        wrapRef.current?.contains(node) ||
        menuRef.current?.contains(node) ||
        compactFieldRef.current?.contains(node)
      ) {
        return;
      }
      setOpen(false);
      if (compactOnMobile && compactOpen) closeCompact();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [compactOnMobile, compactOpen]);

  function go(assetType: AssetType, symbol: string) {
    setQ("");
    setOpen(false);
    if (compactOnMobile) setCompactOpen(false);
    router.push(`/symbol/${assetType}/${encodeURIComponent(symbol)}`);
  }

  const list =
    mounted && showList && pos
      ? createPortal(
          <div
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label={msg("globalSearchLabel", "globalSearchPlaceholder")}
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            className="qt-portal-shell fixed z-[90] max-h-64 overflow-auto rounded-none border border-[var(--aw-hairline,var(--border))] !bg-[var(--aw-canvas,var(--panel))] shadow-lg qt-scroll"
          >
            {showSkeleton ? (
              <div>
                <div className="flex items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-2">
                  <InlineLoading
                    label={msg("globalSearchSearching", "loading")}
                    className="text-[11px]"
                  />
                </div>
                <SearchResultSkeleton />
              </div>
            ) : results.length === 0 && !busy ? (
              <div className="px-3 py-3 text-[11px] leading-relaxed text-[var(--muted)]">
                {msg("globalSearchEmpty", "loading")}
              </div>
            ) : results.length === 0 ? null : (
              <>
                {refreshing ? (
                  <div className="flex items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-1.5">
                    <SearchSpinner className="h-3 w-3" />
                    <span className="text-[11px] text-[var(--muted)]">
                      {msg("globalSearchUpdating", "loading")}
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
                          className="flex w-full items-center gap-2 py-1.5 pl-3 pr-9 text-left text-[12px] hover:bg-[var(--surface-2)] data-[active=true]:bg-[var(--brand-soft)]"
                          onMouseEnter={() => setActive(i)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => go(r.assetType, r.symbol)}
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
                          aria-label={
                            inWatchlist
                              ? msg("watchlistIn", "watchAdded")
                              : msg("watchlistAdd", "watchAdded")
                          }
                          title={
                            inWatchlist
                              ? msg("watchlistIn", "watchAdded")
                              : msg("watchlistAdd", "watchAdded")
                          }
                          aria-pressed={inWatchlist || undefined}
                          className={`absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-none transition hover:bg-[var(--surface-2)] ${
                            inWatchlist
                              ? "text-[#e11d48]"
                              : "text-[var(--muted)] opacity-60 group-hover:opacity-100 hover:!text-[#e11d48]"
                          }`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleWatch(r);
                          }}
                        >
                          {watchPending ? (
                            <SearchSpinner className="h-3 w-3" />
                          ) : (
                            <IconHeart
                              filled={inWatchlist}
                              className="h-3.5 w-3.5"
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>,
          document.body,
        )
      : null;

  const field = (
    <label
      ref={fieldRef}
      className={`relative flex h-7 items-center ${
        compactOnMobile ? "min-w-0 flex-1" : "w-[12.5rem] sm:w-[14rem] lg:w-[16rem]"
      }`}
    >
      <span className="sr-only">
        {msg("globalSearchLabel", "globalSearchPlaceholder")}
      </span>
      <span className="pointer-events-none absolute left-2 text-[var(--muted)]">
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
        </svg>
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
            if (compactOnMobile) closeCompact();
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
            if (busy && results.length === 0) return;
            const hit = results[active] ?? results[0];
            if (hit) go(hit.assetType, hit.symbol);
          }
        }}
        placeholder={
          compactOnMobile && t.has("globalSearchPlaceholderShort")
            ? t("globalSearchPlaceholderShort")
            : t("globalSearchPlaceholder")
        }
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-busy={busy || undefined}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        className={`h-7 w-full rounded-none text-[12px] leading-none tracking-[-0.1px] text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] ${
          compactOnMobile
            ? "min-w-0 border-0 bg-transparent pl-7 pr-2 focus:bg-transparent"
            : "border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] pl-7 pr-8 focus:border-[var(--brand)]/40 focus:bg-[var(--aw-canvas,var(--panel))]"
        }`}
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
            ref={compactBtnRef}
            type="button"
            aria-label={msg("globalSearchLabel", "globalSearchPlaceholder")}
            title={msg("globalSearchLabel", "globalSearchPlaceholder")}
            onClick={openCompact}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none text-[var(--muted)]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {mounted && compactOpen
          ? createPortal(
              <div
                ref={compactFieldRef}
                style={{ top: compactTop }}
                className="qt-portal-shell fixed inset-x-1.5 z-[85] flex items-center rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-canvas,var(--panel))] shadow-[0_6px_20px_rgba(0,0,0,0.12)]"
              >
                {field}
                <span
                  aria-hidden
                  className="h-4 w-px shrink-0 bg-[var(--aw-hairline,var(--border))]"
                />
                <button
                  type="button"
                  aria-label={t("close")}
                  title={t("close")}
                  onClick={closeCompact}
                  className="inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden
                  >
                    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>,
              document.body,
            )
          : null}
        {list}
      </>
    );
  }

  return (
    <div ref={wrapRef} className={`flex min-w-0 items-center ${className}`}>
      {field}
      {list}
    </div>
  );
}
