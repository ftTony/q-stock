"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { RecentSymbol } from "@/lib/symbol/recent-symbols";

export type RecentTabsContextMenuState = {
  x: number;
  y: number;
  item: RecentSymbol;
  index: number;
  count: number;
} | null;

type Props = {
  open: RecentTabsContextMenuState;
  onClose: () => void;
  onRename: (item: RecentSymbol) => void;
  onCopy: (item: RecentSymbol) => void;
  onRefresh: (item: RecentSymbol) => void;
  onMove: (item: RecentSymbol, delta: -1 | 1) => void;
  onDismiss: (item: RecentSymbol) => void;
  onDismissOthers: (item: RecentSymbol) => void;
};

function MenuItem({
  label,
  onClick,
  disabled,
  trailing,
  icon,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  trailing?: ReactNode;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[12px] leading-none tracking-[-0.12px] transition ${
        disabled
          ? "cursor-not-allowed text-[var(--muted)] opacity-50"
          : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
      }`}
    >
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[var(--muted)]">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trailing ? (
        <span className="shrink-0 text-[11px] text-[var(--muted)] tabular-nums">
          {trailing}
        </span>
      ) : null}
    </button>
  );
}

function MenuSep() {
  return (
    <div className="my-1 border-t border-[var(--border)]" role="separator" />
  );
}

function PencilIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M11.5 2.5l2 2L5 13H3v-2L11.5 2.5z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect
        x="5.5"
        y="5.5"
        width="7"
        height="7"
        rx="0.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M3.5 10.5V3.5H10.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M13 8a5 5 0 1 1-1.2-3.3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M13 3.5V7h-3.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden>
      {dir === "left" ? (
        <path
          d="M10 3.5L5.5 8 10 12.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M6 3.5L10.5 8 6 12.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M4 4l8 8M12 4L4 12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseOthersIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M3 4.5h7M3 8h7M3 11.5h4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M11 10l3 3M14 10l-3 3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Recent-tab right-click menu (portal). Matches workbench density, not TV chrome. */
export function SymbolRecentTabsContextMenu({
  open,
  onClose,
  onRename,
  onCopy,
  onRefresh,
  onMove,
  onDismiss,
  onDismissOthers,
}: Props) {
  const t = useTranslations("symbolLayout");
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "F2") {
        e.preventDefault();
        onRename(open.item);
        onClose();
        return;
      }
      if (e.altKey && e.shiftKey && e.key === "ArrowLeft") {
        e.preventDefault();
        if (open.index > 0) onMove(open.item, -1);
        onClose();
        return;
      }
      if (e.altKey && e.shiftKey && e.key === "ArrowRight") {
        e.preventDefault();
        if (open.index < open.count - 1) onMove(open.item, 1);
        onClose();
      }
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
  }, [open, onClose, onRename, onMove]);

  if (!mounted || !open) return null;

  const pad = 8;
  const approxW = 220;
  const approxH = 248;
  const left = Math.min(
    open.x,
    Math.max(pad, window.innerWidth - approxW - pad),
  );
  const top = Math.min(
    open.y,
    Math.max(pad, window.innerHeight - approxH - pad),
  );
  const canLeft = open.index > 0;
  const canRight = open.index < open.count - 1;
  const canCloseOthers = open.count > 1;

  return createPortal(
    <div
      ref={rootRef}
      role="menu"
      aria-label={t("recentTabsMenu")}
      style={{ top, left }}
      className="fixed z-[95] min-w-[13.5rem] overflow-hidden rounded-none border border-[var(--border)] bg-[var(--panel)] py-1 shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
    >
      <MenuItem
        icon={<PencilIcon />}
        label={t("recentTabRename")}
        trailing="F2"
        onClick={() => {
          onRename(open.item);
          onClose();
        }}
      />
      <MenuItem
        icon={<CopyIcon />}
        label={t("recentTabCopy")}
        onClick={() => {
          onCopy(open.item);
          onClose();
        }}
      />
      <MenuItem
        icon={<RefreshIcon />}
        label={t("recentTabRefresh")}
        onClick={() => {
          onRefresh(open.item);
          onClose();
        }}
      />
      <MenuSep />
      <MenuItem
        icon={<ArrowIcon dir="left" />}
        label={t("recentTabMoveLeft")}
        trailing="Alt+Shift+←"
        disabled={!canLeft}
        onClick={() => {
          onMove(open.item, -1);
          onClose();
        }}
      />
      <MenuItem
        icon={<ArrowIcon dir="right" />}
        label={t("recentTabMoveRight")}
        trailing="Alt+Shift+→"
        disabled={!canRight}
        onClick={() => {
          onMove(open.item, 1);
          onClose();
        }}
      />
      <MenuSep />
      <MenuItem
        icon={<CloseIcon />}
        label={t("recentTabCloseMenu")}
        onClick={() => {
          onDismiss(open.item);
          onClose();
        }}
      />
      <MenuItem
        icon={<CloseOthersIcon />}
        label={t("recentTabCloseOthers")}
        disabled={!canCloseOthers}
        onClick={() => {
          onDismissOthers(open.item);
          onClose();
        }}
      />
    </div>,
    document.body,
  );
}
