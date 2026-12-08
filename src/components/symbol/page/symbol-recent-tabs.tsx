"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import type { SearchHit } from "@/components/layout/global-symbol-search-shared";
import type { AssetType } from "@/lib/types";
import { useCompanyProfile } from "@/hooks/query/use-company-profile";
import { useSearchListQuotes } from "@/hooks/query/use-search-list-quotes";
import { SymbolLogoMark } from "@/components/symbol/page/symbol-logo-mark";
import { useSymbolNavPending } from "@/components/symbol/page/symbol-nav-pending";
import {
  SymbolRecentTabsContextMenu,
  type RecentTabsContextMenuState,
} from "@/components/symbol/page/symbol-recent-tabs-context-menu";
import { ensureRecentTabVisible } from "@/components/symbol/page/ensure-recent-tab-visible";
import { recentTabHoverTitle } from "@/components/symbol/page/recent-tab-hover-title";
import { prefetchSymbolHot } from "@/lib/symbol/prefetch-symbol-hot";
import {
  dismissOtherRecentSymbols,
  dismissRecentSymbol,
  listRecentSymbols,
  moveRecentSymbol,
  recentIdentityKey,
  renameRecentSymbol,
  subscribeRecentSymbols,
  type RecentSymbol,
} from "@/lib/symbol/recent-symbols";
import {
  displayName,
  isLatinOnlyName,
  preferChineseNames,
  seededDisplayName,
} from "@/lib/market-names";

type Props = {
  currentSymbol: string;
  currentAssetType: AssetType;
  className?: string;
};

const EMPTY_RECENT: RecentSymbol[] = [];

function useRecentSymbols(): RecentSymbol[] {
  return useSyncExternalStore(
    subscribeRecentSymbols,
    listRecentSymbols,
    () => EMPTY_RECENT,
  );
}

function displayLabel(item: RecentSymbol): string {
  return item.label?.trim() || item.symbol;
}

function RecentTabLink({
  item,
  active,
  label,
  onNavigate,
  onWarm,
  quote,
}: {
  item: RecentSymbol;
  active: boolean;
  label: string;
  onNavigate: (item: RecentSymbol) => void;
  onWarm: (item: RecentSymbol) => void;
  quote?: { price: number; percentChange: number } | null;
}) {
  const locale = useLocale();
  const companyQuery = useCompanyProfile(item.symbol, item.assetType, locale, {
    enabled: item.assetType !== "crypto",
  });
  const apiName =
    companyQuery.data?.profile?.name?.trim() ||
    companyQuery.data?.profile?.companyName?.trim() ||
    "";
  // Match quote bar: zh UI prefers CJK seed (苹果) over Latin API names (Apple Inc.).
  const liveForLocale =
    preferChineseNames(locale) && (!apiName || isLatinOnlyName(apiName))
      ? seededDisplayName(item.symbol, item.assetType, locale) || apiName
      : apiName;
  const companyName = displayName(
    item.symbol,
    item.assetType,
    liveForLocale || undefined,
    locale,
  );

  return (
    <Link
      href={`/symbol/${item.assetType}/${encodeURIComponent(item.symbol)}`}
      role="tab"
      aria-selected={active}
      title={recentTabHoverTitle(item, companyName, quote, locale)}
      onPointerEnter={() => {
        if (!active) onWarm(item);
      }}
      onFocus={() => {
        if (!active) onWarm(item);
      }}
      onClick={() => onNavigate(item)}
      className={`inline-flex max-w-[10.5rem] items-center gap-1.5 px-2.5 text-[12px] font-medium leading-none tracking-[-0.12px] no-underline ${
        active
          ? "text-[var(--foreground)]"
          : "text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      <SymbolLogoMark
        symbol={item.symbol}
        assetType={item.assetType}
        size={16}
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function SymbolRecentTabs({
  currentSymbol,
  currentAssetType,
  className = "",
}: Props) {
  const t = useTranslations("symbolLayout");
  const items = useRecentSymbols();
  const { setPending } = useSymbolNavPending();
  const queryClient = useQueryClient();
  const router = useRouter();
  const quoteHits = useMemo<SearchHit[]>(
    () =>
      items.map((item) => ({
        symbol: item.symbol,
        assetType: item.assetType,
        description: item.symbol,
      })),
    [items],
  );
  const tabQuotes = useSearchListQuotes(quoteHits, items.length > 0);
  const activeKey = recentIdentityKey({
    symbol: currentSymbol,
    assetType: currentAssetType,
  });
  const [ctxMenu, setCtxMenu] = useState<RecentTabsContextMenuState>(null);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  /** Reserve arrow slots whenever content overflows — avoid mount flash. */
  const [scrollChrome, setScrollChrome] = useState(false);

  const updateScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      setScrollChrome(false);
      return;
    }
    const max = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft;
    setScrollChrome(max > 1);
    setCanScrollLeft(left > 1);
    setCanScrollRight(max > 1 && left < max - 1);
  }, []);

  useEffect(() => {
    if (!renamingKey) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [renamingKey]);

  const revealActiveTab = useCallback(
    (behavior: ScrollBehavior = "auto") => {
      const el = scrollerRef.current;
      if (!el) return;
      const active = el.querySelector<HTMLElement>('[data-active="true"]');
      if (active) ensureRecentTabVisible(el, active, { behavior });
      updateScrollEdges();
    },
    [updateScrollEdges],
  );

  // Before paint: measure overflow + align active tab so remounts do not
  // flash arrow chrome or scroll position for a frame.
  useLayoutEffect(() => {
    updateScrollEdges();
    revealActiveTab("auto");
  }, [activeKey, items.length, updateScrollEdges, revealActiveTab]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => updateScrollEdges();
    el.addEventListener("scroll", onScroll, { passive: true });
    // Only re-reveal when the strip's *viewport* width changes (creds prompt
    // halves the lane). Ignore scrollWidth-only noise from paints / data load.
    let lastClientWidth = el.clientWidth;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            updateScrollEdges();
            const next = el.clientWidth;
            if (Math.abs(next - lastClientWidth) < 1) return;
            lastClientWidth = next;
            revealActiveTab("auto");
          })
        : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
    };
  }, [items.length, updateScrollEdges, revealActiveTab]);

  const scrollByDir = useCallback(
    (dir: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el) return;
      const step = Math.max(120, Math.floor(el.clientWidth * 0.55));
      el.scrollBy({ left: dir * step, behavior: "smooth" });
    },
    [],
  );

  const onCloseBtn = useCallback((item: RecentSymbol, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dismissRecentSymbol(item);
  }, []);

  const onWarm = useCallback(
    (item: RecentSymbol) => {
      if (
        item.symbol === currentSymbol &&
        item.assetType === currentAssetType
      ) {
        return;
      }
      const href = `/symbol/${item.assetType}/${encodeURIComponent(item.symbol)}`;
      try {
        router.prefetch(href);
      } catch {
        /* ignore */
      }
      prefetchSymbolHot(queryClient, item.assetType, item.symbol);
    },
    [currentAssetType, currentSymbol, queryClient, router],
  );

  const onNavigate = useCallback(
    (item: RecentSymbol) => {
      if (
        item.symbol === currentSymbol &&
        item.assetType === currentAssetType
      ) {
        return;
      }
      onWarm(item);
      setPending({ symbol: item.symbol, assetType: item.assetType });
    },
    [currentSymbol, currentAssetType, onWarm, setPending],
  );

  const onContextMenu = useCallback(
    (item: RecentSymbol, index: number, e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setCtxMenu({
        x: e.clientX,
        y: e.clientY,
        item,
        index,
        count: items.length,
      });
    },
    [items.length],
  );

  const startRename = useCallback((item: RecentSymbol) => {
    setRenamingKey(recentIdentityKey(item));
    setRenameDraft(item.label?.trim() || item.symbol);
  }, []);

  const commitRename = useCallback(
    (item: RecentSymbol) => {
      const next = renameDraft.trim();
      renameRecentSymbol(
        item,
        next.length === 0 || next === item.symbol ? null : next,
      );
      setRenamingKey(null);
    },
    [renameDraft],
  );

  const onCopy = useCallback(async (item: RecentSymbol) => {
    try {
      await navigator.clipboard.writeText(item.symbol);
    } catch {
      /* ignore */
    }
  }, []);

  const onRefresh = useCallback(
    (item: RecentSymbol) => {
      void queryClient.invalidateQueries({
        predicate: (query) => {
          const key = query.queryKey;
          if (!Array.isArray(key) || key[0] !== "symbol") return false;
          return key[2] === item.assetType && key[3] === item.symbol;
        },
      });
      const isCurrent =
        item.symbol === currentSymbol && item.assetType === currentAssetType;
      if (isCurrent) {
        router.refresh();
        return;
      }
      setPending({ symbol: item.symbol, assetType: item.assetType });
      router.push(
        `/symbol/${item.assetType}/${encodeURIComponent(item.symbol)}`,
      );
    },
    [
      currentAssetType,
      currentSymbol,
      queryClient,
      router,
      setPending,
    ],
  );

  const onRenameKeyDown = useCallback(
    (item: RecentSymbol, e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitRename(item);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setRenamingKey(null);
      }
    },
    [commitRename],
  );

  if (items.length === 0) return null;

  return (
    <>
      <div
        className={`aw-recent-tabs-shell flex min-h-0 min-w-0 flex-1 items-stretch ${className}`}
      >
        {scrollChrome ? (
          <ScrollArrow
            dir="left"
            disabled={!canScrollLeft}
            label={t("recentTabsScrollPrev")}
            onClick={() => scrollByDir(-1)}
          />
        ) : null}
        <div
          ref={scrollerRef}
          role="tablist"
          aria-label={t("recentTabs")}
          className="aw-recent-tabs flex min-h-0 min-w-0 flex-1 items-stretch overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, index) => {
            const key = recentIdentityKey(item);
            const active = key === activeKey;
            const renaming = renamingKey === key;
            const label = displayLabel(item);
            return (
              <div
                key={key}
                role="presentation"
                data-active={active ? "true" : undefined}
                onContextMenu={(e) => onContextMenu(item, index, e)}
                className="aw-recent-tab group relative flex h-full min-w-0 shrink-0 items-stretch border-r border-[var(--border)]"
              >
                {renaming ? (
                  <input
                    ref={renameInputRef}
                    value={renameDraft}
                    aria-label={t("recentTabRename")}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => commitRename(item)}
                    onKeyDown={(e) => onRenameKeyDown(item, e)}
                    className="qt-input mx-1 my-1 h-6 w-[7.5rem] min-w-0 rounded-none px-1.5 text-[12px] leading-none"
                  />
                ) : (
                  <RecentTabLink
                    item={item}
                    active={active}
                    label={label}
                    onNavigate={onNavigate}
                    onWarm={onWarm}
                    quote={tabQuotes.get(key) ?? null}
                  />
                )}
                <button
                  type="button"
                  aria-label={t("recentTabClose", { symbol: item.symbol })}
                  title={t("close")}
                  onClick={(e) => onCloseBtn(item, e)}
                  className={`inline-flex h-full w-6 shrink-0 items-center justify-center text-[var(--muted)] transition hover:bg-black/[0.04] hover:text-[var(--foreground)] focus-visible:opacity-100 ${
                    active ? "opacity-70" : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <svg
                    className="h-3 w-3"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    aria-hidden
                  >
                    <path d="M3 3l6 6M9 3L3 9" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
        {scrollChrome ? (
          <ScrollArrow
            dir="right"
            disabled={!canScrollRight}
            label={t("recentTabsScrollNext")}
            onClick={() => scrollByDir(1)}
          />
        ) : null}
      </div>
      <SymbolRecentTabsContextMenu
        open={ctxMenu}
        onClose={() => setCtxMenu(null)}
        onRename={startRename}
        onCopy={onCopy}
        onRefresh={onRefresh}
        onMove={(item, delta) => moveRecentSymbol(item, delta)}
        onDismiss={dismissRecentSymbol}
        onDismissOthers={dismissOtherRecentSymbols}
      />
    </>
  );
}

function ScrollArrow({
  dir,
  disabled,
  label,
  onClick,
}: {
  dir: "left" | "right";
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={label}
      aria-label={label}
      onClick={onClick}
      className="inline-flex h-full w-6 shrink-0 items-center justify-center border-[var(--aw-hairline,var(--border))] text-[var(--muted)] transition hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)] disabled:pointer-events-none disabled:opacity-25"
    >
      <svg
        className="h-3.5 w-3.5"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {dir === "left" ? (
          <path d="M7.5 2.5L4 6l3.5 3.5" />
        ) : (
          <path d="M4.5 2.5L8 6l-3.5 3.5" />
        )}
      </svg>
    </button>
  );
}
