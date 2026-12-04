"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import type { AssetType } from "@/lib/types";
import { useCompanyProfile } from "@/hooks/query/use-company-profile";
import { SymbolLogoMark } from "@/components/symbol/page/symbol-logo-mark";
import { useSymbolNavPending } from "@/components/symbol/page/symbol-nav-pending";
import {
  SymbolRecentTabsContextMenu,
  type RecentTabsContextMenuState,
} from "@/components/symbol/page/symbol-recent-tabs-context-menu";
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

/** Hover title: custom label or company name · symbol (tab text stays the code). */
function recentTabTitle(
  item: RecentSymbol,
  companyName: string | undefined,
): string {
  const custom = item.label?.trim();
  if (custom) return `${custom} · ${item.symbol}`;
  const name = companyName?.trim();
  if (name && name.toUpperCase() !== item.symbol.toUpperCase()) {
    return `${name} · ${item.symbol}`;
  }
  return item.symbol;
}

function RecentTabLink({
  item,
  active,
  label,
  onNavigate,
}: {
  item: RecentSymbol;
  active: boolean;
  label: string;
  onNavigate: (item: RecentSymbol) => void;
}) {
  const locale = useLocale();
  const companyQuery = useCompanyProfile(item.symbol, item.assetType, locale, {
    enabled: item.assetType !== "crypto",
  });
  const companyName =
    companyQuery.data?.profile?.name?.trim() ||
    companyQuery.data?.profile?.companyName?.trim() ||
    "";

  return (
    <Link
      href={`/symbol/${item.assetType}/${encodeURIComponent(item.symbol)}`}
      role="tab"
      aria-selected={active}
      title={recentTabTitle(item, companyName)}
      onClick={() => onNavigate(item)}
      className={`inline-flex max-w-[10.5rem] items-center gap-1.5 px-2.5 text-[12px] leading-none tracking-[-0.12px] no-underline ${
        active
          ? "font-semibold text-[var(--foreground)]"
          : "font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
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
  const activeKey = recentIdentityKey({
    symbol: currentSymbol,
    assetType: currentAssetType,
  });
  const [ctxMenu, setCtxMenu] = useState<RecentTabsContextMenuState>(null);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!renamingKey) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [renamingKey]);

  const onCloseBtn = useCallback((item: RecentSymbol, e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dismissRecentSymbol(item);
  }, []);

  const onNavigate = useCallback(
    (item: RecentSymbol) => {
      if (
        item.symbol === currentSymbol &&
        item.assetType === currentAssetType
      ) {
        return;
      }
      setPending({ symbol: item.symbol, assetType: item.assetType });
    },
    [currentSymbol, currentAssetType, setPending],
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
        role="tablist"
        aria-label={t("recentTabs")}
        className={`aw-recent-tabs qt-scroll flex min-h-0 min-w-0 items-stretch overflow-x-auto ${className}`}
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
