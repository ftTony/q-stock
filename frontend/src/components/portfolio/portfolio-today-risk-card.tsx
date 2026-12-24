"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { usePaperRiskSettings } from "@/hooks/query/use-trading";
import { formatNumber } from "@/lib/format-number";

/** Soft educational strip: day P/L vs configured daily-loss circuit. */
export function PortfolioTodayRiskCard({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("paperRisk");
  const locale = useLocale();
  const riskQuery = usePaperRiskSettings(signedIn);
  if (!signedIn) return null;

  const data = riskQuery.data as
    | {
        dayPnlPct?: number | null;
        circuitBroken?: boolean;
        settings?: { maxDailyLossPct?: number; softOnly?: boolean };
      }
    | undefined;

  if (riskQuery.isLoading && !data) {
    return (
      <div className="border border-[var(--border)] px-3 py-2.5 text-[12px] text-[var(--muted)]">
        {t("todayRiskLoading")}
      </div>
    );
  }

  const dayPnl = data?.dayPnlPct;
  const cap = data?.settings?.maxDailyLossPct ?? 5;
  const broken = Boolean(data?.circuitBroken);
  const soft = data?.settings?.softOnly !== false;
  const pnlLabel =
    dayPnl == null || !Number.isFinite(dayPnl)
      ? "—"
      : `${dayPnl >= 0 ? "+" : ""}${formatNumber(dayPnl, {
          maximumFractionDigits: 2,
          locale,
        })}%`;

  return (
    <div
      className={`border px-3 py-2.5 ${
        broken
          ? "border-[color-mix(in_srgb,var(--down)_40%,var(--border))] bg-[color-mix(in_srgb,var(--down)_6%,transparent)]"
          : "border-[var(--border)]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-[var(--foreground)]">
          {t("todayRiskTitle")}
        </p>
        <p
          className={`text-[14px] font-semibold tabular-nums ${
            dayPnl == null
              ? "text-[var(--muted)]"
              : dayPnl >= 0
                ? "text-[var(--up)]"
                : "text-[var(--down)]"
          }`}
        >
          {pnlLabel}
        </p>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--muted)]">
        <span>
          {broken
            ? soft
              ? t("todayRiskSoftTrip", { cap })
              : t("todayRiskHardTrip", { cap })
            : t("todayRiskCap", { cap })}
        </span>
        <Link
          href="/settings"
          className="text-[var(--brand-text)] underline-offset-2 hover:underline"
        >
          {t("todayRiskSettings")}
        </Link>
      </div>
    </div>
  );
}
