"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import {
  useAddWatchlistGroupItems,
  useWatchlistGroups,
} from "@/hooks/query/use-watchlist-groups";
import { useRemoveWatchlistItem } from "@/hooks/query/use-watchlist";
import { useRouter } from "@/i18n/routing";
import { isMarketIndexSymbol } from "@/lib/market/indices";
import { useSymbolWorkbenchStore } from "@/stores/symbol-workbench-store";
import type { AssetType } from "@/lib/types";

export type WatchlistContextMenuState = {
  x: number;
  y: number;
  symbol: string;
  assetType: AssetType;
} | null;

type Props = {
  open: WatchlistContextMenuState;
  onClose: () => void;
  /** Current symbol page identity — skip nav when matching. */
  currentSymbol: string;
  currentAssetType: AssetType;
  onManage: () => void;
  onAlert: (row: { symbol: string; assetType: AssetType }) => void;
};

function MenuItem({
  label,
  onClick,
  disabled,
  danger,
  trailing,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[13px] transition ${
        disabled
          ? "cursor-not-allowed text-[var(--muted)] opacity-60"
          : danger
            ? "text-[var(--danger)] hover:bg-[var(--surface-2)]"
            : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
      }`}
    >
      <span>{label}</span>
      {trailing}
    </button>
  );
}

/** Watchlist row right-click: alert / trade / manage / edit groups. */
export function SymbolWatchlistContextMenu({
  open,
  onClose,
  currentSymbol,
  currentAssetType,
  onManage,
  onAlert,
}: Props) {
  const t = useTranslations("symbol");
  const router = useRouter();
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);
  const loginModal = useLoginModalOptional();
  const openOrderTicket = useSymbolWorkbenchStore((s) => s.openOrderTicket);
  const queueAfterNav = useSymbolWorkbenchStore((s) => s.queueAfterNav);
  const [mounted, setMounted] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const groupsQuery = useWatchlistGroups(signedIn && Boolean(open));
  const addToGroup = useAddWatchlistGroupItems();
  const removeWatch = useRemoveWatchlistItem();
  const groups = groupsQuery.data?.groups ?? [];

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) {
      setGroupsOpen(false);
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onDoc(e: MouseEvent) {
      if (rootRef.current?.contains(e.target as Node)) return;
      onClose();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDoc);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDoc);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const same =
    open.symbol.toUpperCase() === currentSymbol.toUpperCase() &&
    open.assetType === currentAssetType;
  const canTrade = !isMarketIndexSymbol(open.symbol);
  const pad = 8;
  const approxW = 180;
  const approxH = 180;
  const left = Math.min(
    open.x,
    Math.max(pad, window.innerWidth - approxW - pad),
  );
  const top = Math.min(
    open.y,
    Math.max(pad, window.innerHeight - approxH - pad),
  );

  function goTrade() {
    if (!open) return;
    if (same) {
      openOrderTicket();
      onClose();
      return;
    }
    queueAfterNav("trade");
    router.push(
      `/symbol/${open.assetType}/${encodeURIComponent(open.symbol)}`,
    );
    onClose();
  }

  function handleAlert() {
    if (!open) return;
    if (!signedIn) {
      loginModal?.openLogin();
      onClose();
      return;
    }
    onAlert({ symbol: open.symbol, assetType: open.assetType });
    onClose();
  }

  async function handleAddToGroup(groupId: string) {
    if (!open) return;
    if (!signedIn) {
      loginModal?.openLogin();
      onClose();
      return;
    }
    try {
      await addToGroup.mutateAsync({
        groupId,
        symbol: open.symbol,
        assetType: open.assetType,
      });
    } finally {
      onClose();
    }
  }

  async function handleRemove() {
    if (!open) return;
    if (!signedIn) {
      loginModal?.openLogin();
      onClose();
      return;
    }
    try {
      await removeWatch.mutateAsync({
        symbol: open.symbol,
        assetType: open.assetType,
      });
    } finally {
      onClose();
    }
  }

  return createPortal(
    <div
      ref={rootRef}
      role="menu"
      aria-label={t("watchlistCtxMenu")}
      style={{ top, left }}
      className="fixed z-[95] min-w-[11rem] overflow-visible rounded-none border border-[var(--border)] bg-[var(--panel)] py-1 shadow-[0_12px_40px_rgba(0,0,0,0.28)]"
    >
      <MenuItem
        label={t("watchlistCtxAlert")}
        onClick={handleAlert}
      />
      {canTrade ? (
        <MenuItem
          label={t("tradeDock")}
          onClick={goTrade}
        />
      ) : null}
      <MenuItem
        label={t("watchlistManage")}
        onClick={() => {
          onManage();
          onClose();
        }}
      />
      <div
        className="relative"
        onMouseEnter={() => setGroupsOpen(true)}
        onMouseLeave={() => setGroupsOpen(false)}
      >
        <MenuItem
          label={t("watchlistCtxEditGroups")}
          onClick={() => setGroupsOpen((v) => !v)}
          trailing={
            <span className="text-[10px] text-[var(--muted)]" aria-hidden>
              ›
            </span>
          }
        />
        {groupsOpen ? (
          <div
            role="menu"
            className="absolute left-full top-0 z-[96] ml-0.5 min-w-[9rem] rounded-none border border-[var(--border)] bg-[var(--panel)] py-1 shadow-lg"
          >
            {!signedIn ? (
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-[12px] text-[var(--brand-text)] hover:bg-[var(--surface-2)]"
                onClick={() => {
                  loginModal?.openLogin();
                  onClose();
                }}
              >
                {t("chartCtxLogin")}
              </button>
            ) : groups.length === 0 ? (
              <p className="px-3 py-2 text-[12px] text-[var(--muted)]">
                {t("chartCtxNoGroups")}
              </p>
            ) : (
              groups.map((g) => (
                <MenuItem
                  key={g.id}
                  label={g.name}
                  disabled={addToGroup.isPending}
                  onClick={() => void handleAddToGroup(g.id)}
                />
              ))
            )}
          </div>
        ) : null}
      </div>
      <MenuItem
        label={t("watchlistCtxRemove")}
        danger
        disabled={removeWatch.isPending}
        onClick={() => void handleRemove()}
      />
    </div>,
    document.body,
  );
}
