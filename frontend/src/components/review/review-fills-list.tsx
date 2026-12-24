"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { FLAG_I18N } from "@/components/review/review-flag-labels";
import { formatDateTime, formatNumber } from "@/lib/format-number";
import type { ProcessFill } from "@/lib/review/process-summary";

export type FillFilter = "all" | "tagged" | "flags";

type Props = {
  fills: ProcessFill[];
  filter: FillFilter;
  loading?: boolean;
};

const chip =
  "inline-flex items-center rounded-none border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-px text-[11px] leading-4";

export function ReviewFillsList({ fills, filter, loading }: Props) {
  const t = useTranslations("review");

  const filtered = fills.filter((f) => {
    if (filter === "tagged") return Boolean(f.strategyId);
    if (filter === "flags") return f.flags.length > 0;
    return true;
  });

  if (loading && fills.length === 0) {
    return <p className="text-sm text-[var(--muted)]">{t("fillsLoading")}</p>;
  }

  if (filtered.length === 0) {
    // Empty-period CTA lives in ReviewEmptyNext; filter-empty is quieter.
    return (
      <p className="py-3 text-sm text-[var(--muted)]">
        {fills.length === 0 ? t("fillsEmpty") : t("fillsFilterEmpty")}
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.map((f) => {
        const when = f.filledAt || f.createdAt;
        return (
          <li
            key={f.id}
            className="flex min-w-0 flex-col gap-1.5 border border-[var(--border)] bg-[var(--panel)] px-2.5 py-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-[13px]">
                <Link
                  href={`/symbol/${f.assetType}/${encodeURIComponent(f.symbol)}`}
                  className="font-medium hover:underline"
                >
                  {f.symbol}
                </Link>
                <span
                  className={
                    f.side === "buy" ? "text-[var(--up)]" : "text-[var(--down)]"
                  }
                >
                  {f.side === "buy" ? t("sideBuy") : t("sideSell")}
                </span>
                <span className="tabular-nums text-[var(--muted)]">
                  {formatNumber(f.qty, { maximumFractionDigits: 4 })}
                  {f.filledPrice != null
                    ? ` @ ${formatNumber(f.filledPrice, {
                        maximumFractionDigits: 2,
                      })}`
                    : ""}
                </span>
              </div>
              <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted)]">
                {formatDateTime(when)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {f.strategyId ? (
                <Link
                  href={`/strategies/${f.strategyId}`}
                  className={`${chip} border-[color-mix(in_srgb,var(--brand-text)_28%,var(--border))] bg-[color-mix(in_srgb,var(--brand-text)_8%,var(--panel))] text-[var(--brand-text)]`}
                >
                  {f.strategyName || t("tagged")}
                </Link>
              ) : null}
              {f.flags.map((flag) => (
                <span
                  key={flag}
                  className={`${chip} text-[var(--foreground)]/75`}
                >
                  {t(FLAG_I18N[flag])}
                </span>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
