"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  CustomGroup,
  GroupKey,
} from "@/components/symbol/watchlist/symbol-watchlist-manage-sidebar";
import { IconWatchlistGroupsMore } from "@/components/symbol/watchlist/watchlist-toggle-icons";
import type { AssetType } from "@/lib/types";

const MARKET_ORDER: Array<"all" | AssetType> = [
  "all",
  "stock",
  "hk",
  "cn",
  "crypto",
];

/** How many chips stay visible before overflow (selected always pinned). */
const VISIBLE_CHIP_CAP = 3;

type TabItem = {
  key: GroupKey;
  label: string;
};

type Props = {
  group: GroupKey;
  onSelect: (key: GroupKey) => void;
  customGroups: CustomGroup[];
  labels: {
    groupAll: string;
    stocks: string;
    hk: string;
    cn: string;
    crypto: string;
    more: string;
  };
  className?: string;
};

function marketLabel(
  id: "all" | AssetType,
  labels: Props["labels"],
): string {
  if (id === "all") return labels.groupAll;
  if (id === "stock") return labels.stocks;
  if (id === "hk") return labels.hk;
  if (id === "cn") return labels.cn;
  return labels.crypto;
}

const CHIP_CLASS =
  "aw-toolbar-btn shrink-0 !h-6 !min-h-0 !px-1.5 !text-[11px] leading-none";

/** Compact group switcher — sits inside the watchlist head (no own hairline). */
export function SymbolWatchlistGroupTabs({
  group,
  onSelect,
  customGroups,
  labels,
  className = "",
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const moreRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const allTabs = useMemo<TabItem[]>(() => {
    const markets = MARKET_ORDER.map((id) => ({
      key: id as GroupKey,
      label: marketLabel(id, labels),
    }));
    const customs = customGroups.map((g) => ({
      key: `g:${g.id}` as GroupKey,
      label: g.name,
    }));
    return [...markets, ...customs];
  }, [customGroups, labels]);

  const { visible, overflow } = useMemo(() => {
    if (allTabs.length <= VISIBLE_CHIP_CAP) {
      return { visible: allTabs, overflow: [] as TabItem[] };
    }
    const selected = allTabs.find((t) => t.key === group);
    const rest = allTabs.filter((t) => t.key !== group);
    const pinned: TabItem[] = [];
    if (selected) pinned.push(selected);
    const allTab = rest.find((t) => t.key === "all");
    if (allTab && pinned.length < VISIBLE_CHIP_CAP) {
      pinned.push(allTab);
    }
    for (const t of rest) {
      if (pinned.length >= VISIBLE_CHIP_CAP) break;
      if (pinned.some((p) => p.key === t.key)) continue;
      pinned.push(t);
    }
    const pinnedKeys = new Set(pinned.map((p) => p.key));
    return {
      visible: pinned,
      overflow: allTabs.filter((t) => !pinnedKeys.has(t.key)),
    };
  }, [allTabs, group]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (moreRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDoc);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDoc);
    };
  }, [menuOpen]);

  function openMenu() {
    const el = moreRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = 148;
    const left = Math.min(
      Math.max(8, r.right - width),
      window.innerWidth - width - 8,
    );
    setMenuPos({ top: r.bottom + 4, left });
    setMenuOpen((v) => !v);
  }

  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
        {visible.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={CHIP_CLASS}
            data-active={group === tab.key ? "true" : undefined}
            aria-pressed={group === tab.key}
            onClick={() => onSelect(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {overflow.length > 0 ? (
        <button
          ref={moreRef}
          type="button"
          className={`aw-watchlist-collapse-btn shrink-0 ${
            menuOpen || overflow.some((t) => t.key === group)
              ? "!text-[var(--aw-primary,var(--brand-text))]"
              : ""
          }`}
          aria-expanded={menuOpen}
          aria-haspopup="listbox"
          aria-label={labels.more}
          title={labels.more}
          onClick={openMenu}
        >
          <IconWatchlistGroupsMore className="h-4 w-4" open={menuOpen} />
        </button>
      ) : null}

      {menuOpen && menuPos
        ? createPortal(
            <div
              ref={menuRef}
              role="listbox"
              aria-label={labels.more}
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-[96] max-h-[min(50vh,16rem)] w-[9.25rem] overflow-y-auto rounded-none border border-[var(--border)] bg-[var(--panel)] py-1 shadow-[0_12px_40px_rgba(0,0,0,0.28)]"
            >
              {overflow.map((tab) => {
                const active = group === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`flex w-full items-center px-2.5 py-1.5 text-left text-[12px] transition ${
                      active
                        ? "bg-[var(--brand-soft)] font-medium text-[var(--aw-primary,var(--brand-text))]"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                    }`}
                    onClick={() => {
                      onSelect(tab.key);
                      setMenuOpen(false);
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export function isCustomGroupKey(key: GroupKey): key is `g:${string}` {
  return key.startsWith("g:");
}

export function customGroupId(key: `g:${string}`) {
  return key.slice(2);
}
