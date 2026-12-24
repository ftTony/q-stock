"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

type Props = {
  title: string;
  subtitle?: string;
  dragging?: boolean;
  onClose: () => void;
  headerExtra?: ReactNode;
  children: ReactNode;
};

/** One hairline title row — title + muted identity on the same line. */
export function DeskWidgetFrame({
  title,
  subtitle,
  dragging,
  onClose,
  headerExtra,
  children,
}: Props) {
  const t = useTranslations("desk");

  return (
    <div
      data-dragging={dragging ? "true" : undefined}
      className="desk-widget-frame flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
    >
      <div className="desk-widget-drag flex h-8 shrink-0 cursor-grab items-center gap-1.5 border-b border-[var(--border)] px-2 active:cursor-grabbing">
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="truncate text-[12px] font-semibold leading-none tracking-[-0.12px]">
            {title}
          </span>
          {subtitle ? (
            <span className="truncate text-[11px] font-medium leading-none tabular-nums text-[var(--muted)]">
              {subtitle}
            </span>
          ) : null}
        </div>
        {headerExtra}
        <button
          type="button"
          aria-label={t("closeWidget")}
          title={t("close")}
          onClick={onClose}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-[var(--muted)] transition hover:bg-black/[0.04] hover:text-[var(--foreground)]"
        >
          <svg
            className="h-3 w-3"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M3 3l6 6M9 3L3 9" />
          </svg>
        </button>
      </div>
      <div className="aw relative min-h-0 flex-1 overflow-hidden bg-[var(--panel)]">
        {children}
      </div>
    </div>
  );
}
