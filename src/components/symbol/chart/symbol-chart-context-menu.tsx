"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import {
  prefetchDrawingToolsAndChrome,
  prefetchSymbolLayoutSettingsModal,
} from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import {
  useAddWatchlistGroupItems,
  useWatchlistGroups,
} from "@/hooks/query/use-watchlist-groups";
import type { AssetType } from "@/lib/types";


export type ChartContextMenuState = {
  x: number;
  y: number;
  /** Candle close under the click (limit ticket seed). */
  barClose?: number | null;
} | null;

type Props = {
  open: ChartContextMenuState;
  onClose: () => void;
  symbol: string;
  assetType: AssetType;
  inWatchlist: boolean;
  watchBusy?: boolean;
  onToggleWatchlist: () => void | Promise<void>;
  /** Open paper-trade ticket (hidden for indices). Optional bar close → limit. */
  onOpenTrade?: (barClose?: number | null) => void;
  /** Toggle the left drawing strip (settings gate). */
  onToggleDrawing?: () => void;
  /** Current strip visibility — drives menu label. */
  drawingToolsOpen?: boolean;
  onClearDrawings?: () => void;
  onClearIndicators?: () => void;
  /** Open platform settings (chart section). */
  onOpenSettings?: () => void;
  /** e.g. toast after adding to a group */
  onWatchAdded?: () => void;
};

function MenuItem({
  label,
  onClick,
  onPrefetch,
  disabled,
  danger,
  trailing,
}: {
  label: string;
  onClick?: () => void;
  onPrefetch?: () => void;
  disabled?: boolean;
  danger?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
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

function MenuSep() {
  return (
    <div
      className="my-1 border-t border-[var(--border)]"
      role="separator"
    />
  );
}

/** Chart right-click menu (portal) — rounded glass, Futu-style actions. */
export function SymbolChartContextMenu({
  open,
  onClose,
  symbol,
  assetType,
  inWatchlist,
  watchBusy,
  onToggleWatchlist,
  onOpenTrade,
  onToggleDrawing,
  drawingToolsOpen = false,
  onClearDrawings,
  onClearIndicators,
  onOpenSettings,
  onWatchAdded,
}: Props) {
  const t = useTranslations("symbol");
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);
  const loginModal = useLoginModalOptional();
  const [mounted, setMounted] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const groupsQuery = useWatchlistGroups(signedIn && Boolean(open));
  const addToGroup = useAddWatchlistGroupItems();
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

  const pad = 8;
  const approxW = 180;
  const approxH = 280;
  const left = Math.min(
    open.x,
    Math.max(pad, window.innerWidth - approxW - pad),
  );
  const top = Math.min(
    open.y,
    Math.max(pad, window.innerHeight - approxH - pad),
  );

  async function handleToggleWatch() {
    if (!signedIn) {
      loginModal?.openLogin();
      onClose();
      return;
    }
    await onToggleWatchlist();
    onClose();
  }

  async function handleAddToGroup(groupId: string) {
    if (!signedIn) {
      loginModal?.openLogin();
      onClose();
      return;
    }
    try {
      await addToGroup.mutateAsync({
        groupId,
        symbol,
        assetType,
      });
      onWatchAdded?.();
    } finally {
      onClose();
    }
  }

  return createPortal(
    <div
      ref={rootRef}
      role="menu"
      aria-label={t("chartCtxMenu")}
      style={{ top, left }}
      className="fixed z-[95] min-w-[11rem] overflow-visible rounded-none border border-[var(--border)] bg-[var(--panel)] py-1 shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
    >
      <MenuItem
        label={inWatchlist ? t("chartCtxRemoveWatch") : t("chartCtxAddWatch")}
        disabled={watchBusy}
        onClick={() => void handleToggleWatch()}
      />

      <div
        className="relative"
        onMouseEnter={() => setGroupsOpen(true)}
        onMouseLeave={() => setGroupsOpen(false)}
      >
        <MenuItem
          label={t("chartCtxAddToGroup")}
          onClick={() => setGroupsOpen((v) => !v)}
          trailing={
            <span className="text-[10px] text-[var(--muted)]" aria-hidden>
              ?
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

      {onOpenTrade ? (
        <MenuItem
          label={t("tradeDock")}
          onClick={() => {
            onOpenTrade(open.barClose);
            onClose();
          }}
        />
      ) : null}

      <MenuSep />

      {onToggleDrawing ? (
        <MenuItem
          label={
            drawingToolsOpen
              ? t("chartCtxHideDrawing")
              : t("chartCtxEnableDrawing")
          }
          onPrefetch={() => {
            if (!drawingToolsOpen) void prefetchDrawingToolsAndChrome();
          }}
          onClick={() => {
            onToggleDrawing();
            onClose();
          }}
        />
      ) : null}
      {onClearDrawings ? (
        <MenuItem
          label={t("chartCtxClearDrawings")}
          onClick={() => {
            onClearDrawings();
            onClose();
          }}
        />
      ) : null}
      {onClearIndicators ? (
        <MenuItem
          label={t("chartCtxClearIndicators")}
          onClick={() => {
            onClearIndicators();
            onClose();
          }}
        />
      ) : null}
      {onOpenSettings ? (
        <MenuItem
          label={t("chartCtxSettings")}
          onPrefetch={() => {
            void prefetchSymbolLayoutSettingsModal();
          }}
          onClick={() => {
            onOpenSettings();
            onClose();
          }}
        />
      ) : null}
    </div>,
    document.body,
  );
}
