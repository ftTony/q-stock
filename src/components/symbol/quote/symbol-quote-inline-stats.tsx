"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCompactAmount, formatNumber } from "@/lib/format-number";
import type { Quote } from "@/lib/types";

type Props = {
  quote: Quote;
  /** Hide volume / turnover for indices. */
  hideVolume?: boolean;
};

function fmtPx(n: number | null | undefined, locale: string): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return formatNumber(n, {
    locale,
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
}

function tintVsPrev(
  value: number | null | undefined,
  prev: number | null | undefined,
): string {
  if (
    value == null ||
    prev == null ||
    !Number.isFinite(value) ||
    !Number.isFinite(prev) ||
    !(prev > 0)
  ) {
    return "text-[var(--aw-ink,var(--foreground))]";
  }
  if (value > prev) return "text-[var(--up)]";
  if (value < prev) return "text-[var(--down)]";
  return "text-[var(--aw-ink,var(--foreground))]";
}

function Stat({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <span className="inline-flex shrink-0 items-baseline gap-1">
      <span className="text-[11px] leading-none text-[var(--muted)]">
        {label}
      </span>
      <span
        className={`text-[12px] font-medium tabular-nums leading-none tracking-[-0.12px] ${valueClass ?? "text-[var(--aw-ink,var(--foreground))]"}`}
      >
        {value}
      </span>
    </span>
  );
}

/** Stack quote mid-strip: open / high / low / vol — fills empty flex without tabs. */
export function SymbolQuoteInlineStats({ quote, hideVolume }: Props) {
  const t = useTranslations("symbol");
  const locale = useLocale();
  const prev = quote.previousClose;
  const compact = (v: number | null | undefined) =>
    formatCompactAmount(v, { locale, empty: "—" });

  return (
    <div
      className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto px-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:gap-4"
      aria-label={t("quotePanel")}
    >
      <Stat label={t("open")} value={fmtPx(quote.open, locale)} />
      <Stat
        label={t("high")}
        value={fmtPx(quote.high, locale)}
        valueClass={tintVsPrev(quote.high, prev)}
      />
      <Stat
        label={t("low")}
        value={fmtPx(quote.low, locale)}
        valueClass={tintVsPrev(quote.low, prev)}
      />
      {!hideVolume ? (
        <>
          <Stat label={t("volume")} value={compact(quote.volume)} />
          {quote.turnover != null && Number.isFinite(quote.turnover) ? (
            <Stat label={t("turnover")} value={compact(quote.turnover)} />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
