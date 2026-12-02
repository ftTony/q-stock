"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { StrategyRulesCompact } from "@/components/strategy/strategy-rules-summary";
import type { TradeStrategyOpt } from "@/components/trading/trade-ticket-strategy";
import { formatDate } from "@/lib/format-number";

type Props = {
  strategies: TradeStrategyOpt[];
  strategyId: string;
  planStrategyId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
};

function formatUpdated(iso: string | undefined, locale: string): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const label = formatDate(t, { locale });
  return label || null;
}

export function TradeStrategyPickModal({
  strategies,
  strategyId,
  planStrategyId,
  onSelect,
  onClose,
}: Props) {
  const t = useTranslations("trading");
  const tSt = useTranslations("strategies");
  const locale = useLocale();

  useEffect(() => {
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
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 appearance-none border-0 bg-black/45"
        aria-label={t("strategyPickClose")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="trade-strategy-pick-title"
        className="relative z-10 flex max-h-[min(78vh,36rem)] w-full max-w-md flex-col overflow-hidden border border-[var(--border)] bg-[var(--panel)] shadow-[0_12px_40px_rgba(15,23,42,0.2)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <h2
            id="trade-strategy-pick-title"
            className="text-[15px] font-semibold tracking-tight"
          >
            {t("strategyPickTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
            aria-label={t("strategyPickClose")}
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

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain qt-scroll">
          <button
            type="button"
            onClick={() => onSelect("")}
            className={`flex w-full flex-col gap-0.5 border-b border-[var(--border)] px-4 py-3.5 text-left hover:bg-[var(--surface-2)] ${
              !strategyId
                ? "bg-[color-mix(in_srgb,var(--brand)_8%,transparent)]"
                : ""
            }`}
          >
            <span className="text-[13px] font-medium">{t("strategyNone")}</span>
            <span className="text-[11px] text-[var(--muted)]">
              {t("strategyPickNoneHint")}
            </span>
          </button>

          {strategies.length === 0 ? (
            <div className="space-y-3 px-4 py-8 text-center">
              <p className="text-[13px] text-[var(--muted)]">
                {t("strategyPickEmpty")}
              </p>
              <Link
                href="/strategies"
                className="qt-btn qt-btn-primary inline-flex h-9 items-center px-4 text-[13px]"
                onClick={onClose}
              >
                {tSt("newStrategy")}
              </Link>
            </div>
          ) : (
            <ul className="space-y-0 p-3">
              {strategies.map((s) => {
                const active = s.id === strategyId;
                const isPlan =
                  Boolean(planStrategyId) && s.id === planStrategyId;
                const updated = formatUpdated(s.updatedAt, locale);
                return (
                  <li key={s.id} className="pb-2 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onSelect(s.id)}
                      className={`w-full border px-3 py-3 text-left transition-colors hover:border-[var(--foreground)]/25 ${
                        active
                          ? "border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)]"
                          : "border-[var(--border)] bg-[var(--panel)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13px] font-semibold tracking-tight">
                            {s.name}
                          </span>
                          {isPlan ? (
                            <span className="shrink-0 border border-[var(--brand)]/30 bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--brand-text)]">
                              {t("strategyPickPlanBadge")}
                            </span>
                          ) : null}
                          {active ? (
                            <span className="shrink-0 text-[10px] font-medium text-[var(--brand-text)]">
                              {t("strategyPickSelected")}
                            </span>
                          ) : null}
                        </span>
                        {updated ? (
                          <span className="shrink-0 text-[10px] tabular-nums text-[var(--muted)]">
                            {updated}
                          </span>
                        ) : null}
                      </div>
                      {s.description?.trim() ? (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--muted)]">
                          {s.description.trim()}
                        </p>
                      ) : null}
                      <div className="mt-2 border-t border-[var(--border)] pt-2">
                        <StrategyRulesCompact rules={s.rules} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {strategies.length > 0 ? (
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-2.5">
            <Link
              href="/strategies"
              className="text-[12px] text-[var(--brand-text)] hover:underline"
              onClick={onClose}
            >
              {t("strategyPickManage")}
            </Link>
            <Link
              href="/strategies"
              className="text-[12px] text-[var(--muted)] hover:text-[var(--brand-text)]"
              onClick={onClose}
            >
              {tSt("newStrategy")}
            </Link>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
