"use client";

import { useEffect, useRef, useState } from "react";
import { TopbarPortalMenu } from "@/components/layout/topbar-portal-menu";
import { listUserChartIndicators } from "@/components/charts/indicators/chart-user-indicator-store";
import {
  USER_INDICATORS_CHANGED_EVENT,
} from "@/components/charts/indicators/chart-user-indicator-register";
import type { UserChartIndicatorScript } from "@/components/charts/indicators/chart-user-indicator-types";

type Props = {
  scriptId: string;
  label: string;
  switchLabel: string;
  onSelect: (id: string) => void;
};

/** Compact title-bar control to switch among saved custom scripts. */
export function ChartCustomIndicatorScriptSwitcher({
  scriptId,
  label,
  switchLabel,
  onSelect,
}: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<UserChartIndicatorScript[]>([]);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const refresh = () => setItems(listUserChartIndicators());
    refresh();
    window.addEventListener(USER_INDICATORS_CHANGED_EVENT, refresh);
    return () =>
      window.removeEventListener(USER_INDICATORS_CHANGED_EVENT, refresh);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex max-w-[11rem] items-center gap-1 truncate rounded-none px-1.5 py-0.5 text-left text-[11px] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={switchLabel}
        title={switchLabel}
      >
        <span className="min-w-0 truncate font-medium">{label}</span>
        <svg
          className="h-3 w-3 shrink-0 opacity-70"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <TopbarPortalMenu
        open={open}
        anchorRef={btnRef}
        menuRef={menuRef}
        align="left"
        width={240}
        className="qt-portal-shell overflow-hidden border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-lg"
      >
        <div
          role="listbox"
          aria-label={switchLabel}
          className="py-1"
        >
          {items.map((row) => {
            const active = row.id === scriptId;
            return (
              <button
                key={row.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  if (!active) onSelect(row.id);
                }}
                className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] ${
                  active
                    ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <span className="min-w-0 flex-1 truncate font-medium">
                  {row.name}
                </span>
                <span className="shrink-0 border border-[var(--aw-hairline,var(--border))] px-1 py-0.5 text-[10px] tabular-nums text-[var(--muted)]">
                  {row.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </TopbarPortalMenu>
    </>
  );
}
