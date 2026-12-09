"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { SHORTCUT_ACTIONS } from "@/lib/shortcuts/defaults";
import { formatChordLabel } from "@/lib/shortcuts/chord";
import { readEffectiveKeymap } from "@/lib/shortcuts/storage";
import { prefetchSymbolLayoutSettingsModal } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { emitSymbolShortcut } from "@/lib/shortcuts/bus";
import type { ShortcutGroupId } from "@/lib/shortcuts/types";
import { useMounted } from "@/hooks/use-mounted";
import { SymbolChartToolsHelp } from "@/components/symbol/page/symbol-chart-tools-help";

type Props = {
  open: boolean;
  onClose: () => void;
};

const GROUP_ORDER: ShortcutGroupId[] = ["nav", "chart", "discipline"];

export function SymbolShortcutsHelp({ open, onClose }: Props) {
  const t = useTranslations("shortcuts");
  const mounted = useMounted();
  const map = readEffectiveKeymap();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 appearance-none border-0 bg-black/45"
        aria-label={t("close")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="symbol-shortcuts-help-title"
        className="relative z-10 flex max-h-[min(80vh,36rem)] w-full max-w-md flex-col overflow-hidden border border-[var(--border)] bg-[var(--panel)] shadow-[0_12px_40px_rgba(15,23,42,0.2)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <h2
            id="symbol-shortcuts-help-title"
            className="text-[15px] font-semibold tracking-tight"
          >
            {t("helpTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
            aria-label={t("close")}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 qt-scroll">
          {GROUP_ORDER.map((group) => {
            const rows = SHORTCUT_ACTIONS.filter((a) => a.group === group);
            return (
              <section key={group}>
                <h3 className="mb-2 text-[11px] font-medium text-[var(--muted)]">
                  {t(`group_${group}`)}
                </h3>
                <ul className="divide-y divide-[var(--border)] border border-[var(--border)]">
                  {rows.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]"
                    >
                      <span className="min-w-0 text-[var(--foreground)]">
                        {t(a.labelKey)}
                      </span>
                      <kbd className="shrink-0 border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--muted)]">
                        {formatChordLabel(map[a.id])}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <SymbolChartToolsHelp />
        </div>

        <div className="shrink-0 border-t border-[var(--border)] px-4 py-2.5">
          <button
            type="button"
            className="text-[12px] text-[var(--brand-text)] hover:underline"
            onMouseEnter={() => {
              void prefetchSymbolLayoutSettingsModal();
            }}
            onFocus={() => {
              void prefetchSymbolLayoutSettingsModal();
            }}
            onClick={() => {
              onClose();
              emitSymbolShortcut("openShortcutsSettings");
            }}
          >
            {t("customize")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
