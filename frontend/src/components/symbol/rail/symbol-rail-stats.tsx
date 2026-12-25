"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { EarningsMetric } from "@/components/market/earnings-panel";
import { formatCompactAmount, formatNumber } from "@/lib/format-number";
import type { AssetType, Quote } from "@/lib/types";

type Props = {
  quote: Quote | null;
  metrics?: EarningsMetric[];
  assetType?: AssetType;
  marketCap?: number | null;
  /** Indices have no shares / valuation / bid fields — hide those rows. */
  isIndex?: boolean;
};

type Cell = {
  labelKey: string;
  value: string;
  /** Compare to prev close for up/down tint (prices only). */
  tint?: number | null;
};

function fmtPx(n: number | null | undefined, locale: string): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return formatNumber(n, {
    locale,
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
}

function fmtRatio(n: number | null | undefined, locale: string): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return formatNumber(n, {
    locale,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function metricOf(metrics: EarningsMetric[], key: string): number | null {
  const hit = metrics.find((m) => m.key === key);
  const v = hit?.value;
  return v != null && Number.isFinite(v) ? v : null;
}

function tintClass(tint: number | null | undefined, prev: number | null): string {
  if (tint == null || prev == null || !Number.isFinite(tint) || !(prev > 0)) {
    return "text-[var(--aw-ink,var(--foreground))]";
  }
  if (tint > prev) return "text-[var(--up)]";
  if (tint < prev) return "text-[var(--down)]";
  return "text-[var(--aw-ink,var(--foreground))]";
}

function PairRow({
  left,
  right,
  prev,
  label,
}: {
  left: Cell;
  right: Cell;
  prev: number | null;
  label: (key: string) => string;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-5 py-1.5">
      {[left, right].map((cell) => (
        <div
          key={cell.labelKey}
          className="flex min-w-0 items-baseline justify-between gap-2"
        >
          <span className="aw-caption shrink-0">
            {label(cell.labelKey)}
          </span>
          <span
            className={`min-w-0 truncate text-right text-[14px] font-medium tabular-nums leading-[1.25] tracking-[-0.16px] ${tintClass(cell.tint, prev)}`}
          >
            {cell.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Futu-style quote strip: 2-column label/value pairs, up/down tint vs prev close,
 * collapsible extras (fundamentals).
 */
export function SymbolRailStats({
  quote,
  metrics = [],
  assetType = "stock",
  marketCap = null,
  isIndex = false,
}: Props) {
  const t = useTranslations("symbol");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const label = (key: string) => t(key as "high");
  const compact = (n: number | null | undefined) =>
    formatCompactAmount(n, { locale });

  const prev = quote?.previousClose ?? null;
  const mktCap =
    (quote?.marketCap != null && quote.marketCap > 0
      ? quote.marketCap
      : null) ??
    marketCap ??
    (() => {
      const m = metricOf(metrics, "marketCapitalization");
      return m != null ? m * 1e6 : null;
    })();

  const peTtm =
    quote?.peTtm != null && Number.isFinite(quote.peTtm)
      ? quote.peTtm
      : metricOf(metrics, "peTTM");
  const peStatic =
    quote?.peStatic != null && Number.isFinite(quote.peStatic)
      ? quote.peStatic
      : metricOf(metrics, "peNormalizedAnnual");
  const pb =
    quote?.pb != null && Number.isFinite(quote.pb)
      ? quote.pb
      : metricOf(metrics, "pbAnnual");
  const weekHigh =
    quote?.week52High != null && quote.week52High > 0
      ? quote.week52High
      : metricOf(metrics, "52WeekHigh");
  const weekLow =
    quote?.week52Low != null && quote.week52Low > 0
      ? quote.week52Low
      : metricOf(metrics, "52WeekLow");
  const beta =
    quote?.beta != null && Number.isFinite(quote.beta)
      ? quote.beta
      : metricOf(metrics, "beta");

  const sharesOut =
    quote?.sharesOutstanding != null && quote.sharesOutstanding > 0
      ? quote.sharesOutstanding
      : (() => {
          const sharesMetric = metricOf(metrics, "shareOutstanding");
          return sharesMetric != null && sharesMetric > 0
            ? sharesMetric * 1e6
            : null;
        })();

  const amplitude =
    quote?.amplitude != null && Number.isFinite(quote.amplitude)
      ? quote.amplitude
      : quote && prev != null && prev > 0
        ? ((quote.high - quote.low) / prev) * 100
        : null;

  const primary: [Cell, Cell][] = [
    [
      {
        labelKey: "high",
        value: fmtPx(quote?.high, locale),
        tint: quote?.high,
      },
      {
        labelKey: "low",
        value: fmtPx(quote?.low, locale),
        tint: quote?.low,
      },
    ],
    [
      {
        labelKey: "open",
        value: fmtPx(quote?.open, locale),
        tint: quote?.open,
      },
      { labelKey: "prevClose", value: fmtPx(prev, locale), tint: null },
    ],
    [
      {
        labelKey: "volume",
        value: compact(quote?.volume),
      },
      {
        labelKey: "amount",
        value: compact(quote?.turnover),
      },
    ],
  ];

  if (assetType !== "crypto" && !isIndex) {
    primary.push([
      {
        labelKey: "mktCap",
        value: compact(mktCap),
      },
      { labelKey: "peTtm", value: fmtRatio(peTtm, locale) },
    ]);
  }

  const extra: [Cell, Cell][] =
    assetType === "crypto" || isIndex
      ? []
      : [
          [
            {
              labelKey: "sharesOut",
              value: compact(sharesOut),
            },
            { labelKey: "pbRatio", value: fmtRatio(pb, locale) },
          ],
          [
            { labelKey: "peStatic", value: fmtRatio(peStatic, locale) },
            {
              labelKey: "amplitude",
              value:
                amplitude != null
                  ? `${formatNumber(amplitude, {
                      locale,
                      maximumFractionDigits: 2,
                    })}%`
                  : "—",
            },
          ],
          [
            {
              labelKey: "week52High",
              value: fmtPx(weekHigh, locale),
              tint: weekHigh,
            },
            {
              labelKey: "week52Low",
              value: fmtPx(weekLow, locale),
              tint: weekLow,
            },
          ],
          [
            { labelKey: "beta", value: fmtRatio(beta, locale) },
            {
              labelKey: "bid",
              value: fmtPx(quote?.bid, locale),
              tint: quote?.bid,
            },
          ],
        ];

  const rows = expanded ? [...primary, ...extra] : primary;

  return (
    <div className="bg-[var(--aw-canvas)] px-3 pt-1.5 pb-1">
      {rows.map((pair, i) => (
        <PairRow
          key={i}
          left={pair[0]}
          right={pair[1]}
          prev={prev}
          label={label}
        />
      ))}
      {extra.length > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-center py-1 text-[var(--aw-ink-muted-48,var(--muted))] hover:text-[var(--aw-ink)]"
          aria-expanded={expanded}
          title={expanded ? t("statsCollapse") : t("statsExpand")}
        >
          <svg
            className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`}
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden
          >
            <path d="M2.5 4.5 L6 8 L9.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sr-only">
            {expanded ? t("statsCollapse") : t("statsExpand")}
          </span>
        </button>
      ) : (
        <div className="h-1" />
      )}
    </div>
  );
}
