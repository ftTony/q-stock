"use client";

import { useEffect, useRef, useState } from "react";
import { TopbarPortalMenu } from "@/components/layout/topbar-portal-menu";
import type {
  UserIndicatorLang,
  UserIndicatorPane,
} from "@/components/charts/indicators/chart-user-indicator-types";

type Props = {
  name: string;
  shortLabel: string;
  lang: UserIndicatorLang;
  pane: UserIndicatorPane;
  onChart: boolean;
  consoleOpen: boolean;
  t: (key: string) => string;
  onName: (v: string) => void;
  onShortLabel: (v: string) => void;
  onLang: (v: UserIndicatorLang) => void;
  onPane: (v: UserIndicatorPane) => void;
  onValidateSave: () => void;
  onToggleChart: () => void;
  onToggleConsole: () => void;
  onOpenManual: () => void;
  onDelete: () => void;
};

function Segmented<T extends string>({
  value,
  options,
  ariaLabel,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  ariaLabel: string;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="mt-0.5 grid grid-cols-2 gap-0 border border-[var(--aw-hairline,var(--border))]"
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            data-active={active || undefined}
            className={`h-7 truncate px-1.5 text-[11px] ${
              active
                ? "bg-[var(--brand-soft)] font-medium text-[var(--brand-text)]"
                : "bg-[var(--panel)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Overflow menu: meta + actions in a compact two-column layout. */
export function ChartCustomIndicatorEditorMoreMenu({
  name,
  shortLabel,
  lang,
  pane,
  onChart,
  consoleOpen,
  t,
  onName,
  onShortLabel,
  onLang,
  onPane,
  onValidateSave,
  onToggleChart,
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
        width={320}
        className="qt-portal-shell rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_12px_40px_rgba(15,23,42,0.18)]"
      >
        <div className="flex flex-col gap-2 px-2.5 py-2.5" role="menu">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] text-[var(--muted)]">
              {t("indicatorCustomName")}
              <input
                className="qt-input mt-0.5 h-7 w-full !rounded-none px-1.5 text-[12px]"
                value={name}
                onChange={(e) => onName(e.target.value)}
              />
            </label>
            <label className="text-[10px] text-[var(--muted)]">
              {t("indicatorCustomShort")}
              <input
                className="qt-input mt-0.5 h-7 w-full !rounded-none px-1.5 text-[12px]"
                value={shortLabel}
                onChange={(e) => onShortLabel(e.target.value)}
              />
            </label>
            <div className="text-[10px] text-[var(--muted)]">
              {t("indicatorCustomPane")}
              <Segmented
                value={pane}
                ariaLabel={t("indicatorCustomPane")}
                onChange={onPane}
                options={[
                  {
                    value: "separate",
                    label: t("indicatorCustomPaneSeparate"),
                  },
                  {
                    value: "candle",
                    label: t("indicatorCustomPaneCandle"),
                  },
                ]}
              />
            </div>
            <div className="text-[10px] text-[var(--muted)]">
              {t("indicatorCustomLang")}
              <Segmented
                value={lang}
                ariaLabel={t("indicatorCustomLang")}
                onChange={onLang}
                options={[
                  { value: "ts", label: "TypeScript" },
                  { value: "py", label: "Python" },
                ]}
              />
            </div>
          </div>

          <div className="border-t border-[var(--aw-hairline,var(--border))]" />

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onValidateSave();
                setOpen(false);
              }}
              className={actionClass}
            >
              {t("indicatorCustomSave")}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleChart();
                setOpen(false);
              }}
              disabled={lang === "py"}
              className={`${actionClass} disabled:opacity-50`}
            >
              {onChart
                ? t("indicatorLibraryRemove")
                : t("indicatorLibraryAdd")}
            </button>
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
          </div>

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

          <p className="px-1 pb-0.5 text-[10px] leading-snug text-[var(--muted)]">
            {t("indicatorCustomApiHint")}
          </p>
        </div>
      </TopbarPortalMenu>
    </>
  );
}
