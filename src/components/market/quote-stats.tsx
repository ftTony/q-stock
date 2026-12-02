"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { EarningsMetric } from "@/components/market/earnings-panel";
import { ChangeAbs, ChangePct } from "@/components/market/price";
import { formatCompactAmount, formatNumber } from "@/lib/format-number";
import type { AssetType, Quote } from "@/lib/types";

function fmt(v: number | null | undefined, digits = 2, locale?: string): string {
  if (v == null || Number.isNaN(v)) return "-";
  return formatNumber(v, {
    locale,
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

function metricValue(metrics: EarningsMetric[], key: string): number | null {
  const m = metrics.find((x) => x.key === key);
  return m?.value ?? null;
}

function StatCell({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] leading-tight text-[var(--muted)] sm:text-[11px]">
        {label}
      </div>
      <div className="mt-0.5 truncate text-xs font-medium tabular-nums sm:text-sm">
        {children}
      </div>
    </div>
  );
}

/** Compact quote metrics grid (no panel chrome). */
export function QuoteStatsGrid({
  quote,
  metrics = [],
  assetType = "stock",
  className = "",
}: {
  quote: Quote;
  metrics?: EarningsMetric[];
  assetType?: AssetType;
  className?: string;
}) {
  const t = useTranslations("symbol");
  const locale = useLocale();
  const isCrypto = assetType === "crypto";
  const compact = (v: number | null | undefined) =>
    formatCompactAmount(v, { locale, empty: "-" });

  const amplitude =
    quote.previousClose > 0
      ? ((quote.high - quote.low) / quote.previousClose) * 100
      : null;

  const weekHigh = metricValue(metrics, "52WeekHigh");
  const weekLow = metricValue(metrics, "52WeekLow");
  const mktCap = metricValue(metrics, "marketCapitalization");
  const pe = metricValue(metrics, "peTTM");
  const beta = metricValue(metrics, "beta");
  const regularSession = quote.regularSession ?? quote;

  return (
    <div
      className={`grid grid-cols-4 gap-x-2 gap-y-1.5 sm:grid-cols-5 sm:gap-x-3 md:grid-cols-6 lg:grid-cols-7 ${className}`}
    >
      <StatCell label={t("open")}>{fmt(quote.open, 2, locale)}</StatCell>
      <StatCell label={t("high")}>{fmt(quote.high, 2, locale)}</StatCell>
      <StatCell label={t("low")}>{fmt(quote.low, 2, locale)}</StatCell>
      <StatCell label={t("prevClose")}>
        {fmt(quote.previousClose, 2, locale)}
      </StatCell>
      <StatCell label={t("changeAmt")}>
        <ChangeAbs value={regularSession.change} />
      </StatCell>
      <StatCell label={t("changePct")}>
        <ChangePct value={regularSession.percentChange} />
      </StatCell>
      <StatCell label={t("amplitude")}>
        {amplitude != null ? `${amplitude.toFixed(2)}%` : "-"}
      </StatCell>
      {!isCrypto && (
        <>
          <StatCell label={t("volume")}>{compact(quote.volume)}</StatCell>
          <StatCell label={t("turnover")}>{compact(quote.turnover)}</StatCell>
          <StatCell label={t("week52High")}>
            {fmt(weekHigh, 2, locale)}
          </StatCell>
          <StatCell label={t("week52Low")}>{fmt(weekLow, 2, locale)}</StatCell>
          <StatCell label={t("mktCap")}>
            {mktCap != null ? compact(mktCap * 1e6) : "-"}
          </StatCell>
          <StatCell label={t("peTtm")}>{fmt(pe, 2, locale)}</StatCell>
          <StatCell label={t("beta")}>{fmt(beta, 2, locale)}</StatCell>
        </>
      )}
    </div>
  );
}

/** Standalone panel variant (title + grid). */
export function QuoteStatsPanel({
  quote,
  metrics = [],
  assetType = "stock",
}: {
  quote: Quote;
  metrics?: EarningsMetric[];
  assetType?: AssetType;
}) {
  const t = useTranslations("symbol");
  return (
    <div className="qt-panel w-full p-3 sm:p-4">
      <div className="mb-2.5 text-base font-semibold tracking-tight text-[var(--foreground)] sm:text-lg">
        {t("quotePanel")}
      </div>
      <QuoteStatsGrid quote={quote} metrics={metrics} assetType={assetType} />
    </div>
  );
}
