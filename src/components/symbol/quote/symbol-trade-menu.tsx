"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { prefetchSettingsModal } from "@/components/layout/shell-ui-prefetch";
import { useSettingsModalOptional } from "@/components/settings/settings-modal-context";

type Props = {
  /** Opens the order ticket (left half of the split button). */
  onOpenTrade: () => void;
  /** Label for the left half, e.g.「交易」. */
  label: string;
};

/** Broker / trade-settings dropdown integrated into the「交易」split button. */
export function SymbolTradeMenu({ onOpenTrade, label }: Props) {
  const t = useTranslations("symbol");
  const settingsModal = useSettingsModalOptional();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const reposition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos({
      top: rect.bottom + 4,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    reposition();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, reposition]);

  const openSection = (section: "trading" | "market") => {
    setOpen(false);
    settingsModal.openSettings({ section });
  };

  const hoverClass =
    "transition hover:bg-[color-mix(in_srgb,var(--aw-on-primary)_12%,transparent)]";

  return (
    <div ref={rootRef} className="hidden lg:block">
      {/* One primary-colored split button: trade | divider | chevron. */}
      <div className="aw-btn-pill !gap-0 !overflow-hidden !p-0">
        <button
          type="button"
          onClick={onOpenTrade}
          onMouseEnter={() => void prefetchSettingsModal()}
          onFocus={() => void prefetchSettingsModal()}
          className={`inline-flex h-full items-center px-3 text-[inherit] ${hoverClass}`}
          title={label}
          data-tour="rail-order"
          data-guide-primary=""
        >
          {label}
        </button>
        <span
          aria-hidden
          className="my-1 h-4 w-px shrink-0 bg-[color-mix(in_srgb,var(--aw-on-primary)_38%,transparent)]"
        />
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          onMouseEnter={() => void prefetchSettingsModal()}
          onFocus={() => void prefetchSettingsModal()}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t("tradeMenu")}
          title={t("tradeMenu")}
          className={`inline-flex h-full w-7 shrink-0 items-center justify-center text-[inherit] ${hoverClass}`}
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      {mounted && open
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={t("tradeMenu")}
              style={{ top: pos.top, right: pos.right }}
              className="fixed z-[80] w-56 border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] py-1 shadow-[0_16px_48px_rgba(0,0,0,0.24)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => openSection("trading")}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12px] text-[var(--foreground)] transition hover:bg-[var(--aw-parchment,var(--surface-2))]"
              >
                <svg className="h-4 w-4 shrink-0 text-[var(--muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
                  <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.56V21a2 2 0 0 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 0 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.56V3a2 2 0 0 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.01a1.7 1.7 0 0 0 1.56 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
                </svg>
                <span>{t("tradeSettings")}</span>
              </button>
              <div className="my-1 border-t border-[var(--aw-hairline,var(--border))]" />
              <button
                type="button"
                role="menuitem"
                disabled
                aria-disabled
                title={t("brokerComingSoon")}
                className="flex w-full cursor-not-allowed items-center gap-2.5 px-3 py-2 text-left text-[12px] text-[var(--muted)] opacity-50"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 10h18M7 15h4" />
                </svg>
                <span>{t("connectBroker")}</span>
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
