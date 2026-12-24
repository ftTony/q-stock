"use client";

import { useEffect, useRef, useState } from "react";
import { TopbarPortalMenu } from "@/components/layout/topbar-portal-menu";

type Props = {
  consoleOpen: boolean;
  t: (key: string) => string;
  onToggleConsole: () => void;
  onOpenManual: () => void;
  onDelete: () => void;
};

/** Overflow: console / manual / delete (meta + save live on the toolbar). */
export function ChartCustomIndicatorEditorMoreMenu({
  consoleOpen,
  t,
  onToggleConsole,
  onOpenManual,
  onDelete,
}: Props) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      const node = e.target as Node;
      if (anchorRef.current?.contains(node)) return;
      if (menuRef.current?.contains(node)) return;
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

  const actionClass =
    "qt-btn qt-btn-ghost h-8 w-full justify-start !rounded-none px-2 text-[12px]";

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-active={open || undefined}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
        aria-label={t("indicatorCustomMore")}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden
        >
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      <TopbarPortalMenu
        open={open}
        anchorRef={anchorRef}
        menuRef={menuRef}
        align="right"
        width={220}
        className="qt-portal-shell rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_12px_40px_rgba(15,23,42,0.18)]"
      >
        <div className="flex flex-col gap-1 px-1.5 py-1.5" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleConsole();
              setOpen(false);
            }}
            className={actionClass}
          >
            {consoleOpen
              ? t("indicatorCustomHideConsole")
              : t("indicatorCustomShowConsole")}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenManual();
              setOpen(false);
            }}
            className={`${actionClass} justify-between`}
          >
            <span>{t("indicatorCustomManual")}</span>
            <span className="text-[10px] text-[var(--muted)]">F1</span>
          </button>
          <div className="border-t border-[var(--aw-hairline,var(--border))]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDelete();
              setOpen(false);
            }}
            className={`${actionClass} !text-[var(--danger)]`}
          >
            {t("indicatorCustomDelete")}
          </button>
          <p className="px-2 pb-1 pt-0.5 text-[10px] leading-snug text-[var(--muted)]">
            {t("indicatorCustomApiHint")}
          </p>
        </div>
      </TopbarPortalMenu>
    </>
  );
}
