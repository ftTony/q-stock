"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { DeskWidgetThumb } from "@/components/desk/desk-widget-thumbs";
import {
  DESK_CATEGORIES,
  DESK_WIDGET_CATALOG,
} from "@/lib/desk/widget-registry";
import type { DeskWidgetCategory, DeskWidgetType } from "@/lib/desk/types";
import {
  DESK_CHART_WIDGET_CAP,
  DESK_WIDGET_CAP,
} from "@/lib/desk/limits";

type Props = {
  open: boolean;
  widgetCount: number;
  chartCount: number;
  onClose: () => void;
  onPick: (type: DeskWidgetType) => void;
  lastError?: string | null;
};

function CategoryIcon({ id }: { id: DeskWidgetCategory }) {
  const common = {
    className: "h-4 w-4 shrink-0",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (id === "symbol") {
    return (
      <svg {...common}>
        <path d="M4 19V5M4 19h16" />
        <path d="M8 15l3-4 3 2 4-6" />
      </svg>
    );
  }
  if (id === "market") {
    return (
      <svg {...common}>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
      </svg>
    );
  }
  if (id === "general") {
    return (
      <svg {...common}>
        <path d="M4 7h16M4 12h16M4 17h16" />
        <circle cx="8" cy="7" r="2" fill="currentColor" stroke="none" />
        <circle cx="16" cy="12" r="2" fill="currentColor" stroke="none" />
        <circle cx="9" cy="17" r="2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === "trade") {
    return (
      <svg {...common}>
        <path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5" />
      </svg>
    );
  }
  if (id === "assets") {
    return (
      <svg {...common}>
        <path d="M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8z" />
        <path d="M8 8V6.5A1.5 1.5 0 0 1 9.5 5h5A1.5 1.5 0 0 1 16 6.5V8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 5h14v11H5z" />
      <path d="M8 9h8M8 12h6" />
      <path d="M9 19h6" />
    </svg>
  );
}

/** Match SettingsModal chrome: header + icon rail + content. */
export function DeskComponentToolbox({
  open,
  widgetCount,
  chartCount,
  onClose,
  onPick,
  lastError,
}: Props) {
  const t = useTranslations("desk");
  const [category, setCategory] = useState<DeskWidgetCategory>("symbol");
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const items = useMemo(
    () => DESK_WIDGET_CATALOG.filter((e) => e.category === category),
    [category],
  );

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        aria-label={t("close")}
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="desk-toolbox-title"
        className="settings-ui relative z-10 flex h-[min(88dvh,40rem)] w-full max-w-[52rem] flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_24px_80px_rgba(15,23,42,0.28)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--aw-hairline,var(--border))] px-5 py-3">
          <div className="min-w-0">
            <h2
              id="desk-toolbox-title"
              className="text-[16px] font-semibold tracking-tight text-[var(--foreground)]"
            >
              {t("toolboxTitle")}
            </h2>
            <p className="mt-0.5 text-[12px] tabular-nums text-[var(--muted)]">
              {t("capsHint", {
                widgets: widgetCount,
                widgetCap: DESK_WIDGET_CAP,
                charts: chartCount,
                chartCap: DESK_CHART_WIDGET_CAP,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)]"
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

        {lastError ? (
          <p className="shrink-0 border-b border-[var(--aw-hairline,var(--border))] px-5 py-2 text-[12px] text-[var(--down)]">
            {lastError}
          </p>
        ) : null}

        <div className="flex min-h-0 flex-1">
          <nav
            className="flex w-[9.5rem] shrink-0 flex-col gap-0.5 border-r border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/60 p-2 sm:w-[11rem]"
            aria-label={t("toolboxTitle")}
          >
            {DESK_CATEGORIES.map((cat) => {
              const active = cat.id === category;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`relative flex items-center gap-2 rounded-none px-2.5 py-2 text-left text-[13px] transition ${
                    active
                      ? "bg-[var(--panel)] font-semibold text-[var(--foreground)] shadow-sm"
                      : "text-[var(--muted)] hover:bg-[var(--panel)]/70 hover:text-[var(--foreground)]"
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden
                      className="absolute inset-y-1.5 left-0 w-[3px] rounded-none bg-[var(--brand)]"
                    />
                  ) : null}
                  <CategoryIcon id={cat.id} />
                  <span className="truncate">{t(cat.labelKey)}</span>
                </button>
              );
            })}
          </nav>

          <div className="qt-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
            {items.length === 0 ? (
              <p className="py-16 text-center text-[13px] text-[var(--muted)]">
                {t("toolboxEmptyCategory")}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {items.map((entry) => {
                  const chartBlocked =
                    entry.isChart && chartCount >= DESK_CHART_WIDGET_CAP;
                  const widgetBlocked = widgetCount >= DESK_WIDGET_CAP;
                  const disabled = chartBlocked || widgetBlocked;
                  return (
                    <button
                      key={entry.type}
                      type="button"
                      disabled={disabled}
                      onClick={() => onPick(entry.type)}
                      className="flex flex-col gap-2 rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] p-2.5 text-left transition hover:border-[color-mix(in_srgb,var(--brand)_35%,var(--border))] hover:bg-[var(--aw-parchment,var(--surface-2))]/40 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <DeskWidgetThumb
                        type={entry.type}
                        muted={!entry.implemented}
                      />
                      <span className="truncate text-[13px] font-medium leading-none tracking-tight text-[var(--foreground)]">
                        {t(entry.labelKey)}
                        {!entry.implemented ? (
                          <span className="ml-1 text-[11px] font-normal text-[var(--muted)]">
                            · {t("placeholderSoon")}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
