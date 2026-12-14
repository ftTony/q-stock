"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  ChangeAbs,
  ChangePct,
  PriceText,
} from "@/components/market/price";
import { formatCompactAmount, formatNumber } from "@/lib/format-number";
import type { AssetType } from "@/lib/types";
import type { Column } from "./constituents-model";

/** Compact volume/turnover — locale units via formatCompactAmount. */
function fmtCompact(n: number | undefined, locale: string): string {
  return formatCompactAmount(n, { locale, positiveOnly: true });
}

function fmtNum(n: number | undefined, locale: string, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return formatNumber(n, {
    locale,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPct(n: number | undefined): string {
  return n == null || !Number.isFinite(n) ? "—" : `${n.toFixed(2)}%`;
}

/**
 * Rebuilt only when the locale / identity inputs change, NOT on every
 * scroll render. Previously ~24 objects + render closures were recreated
 * for each virtual-window update, which made the synchronous scroll commit
 * expensive enough to leave a visible blank gap during fast scrolling.
 */
export function useConstituentsColumns(assetType: AssetType) {
  const t = useTranslations("symbol");
  const locale = useLocale();

  return useMemo<Column[]>(
    () => [
      {
        id: "symbol",
        key: "symbol",
        label: t("watchlistColCode"),
        render: (row) => (
          <Link
            href={`/symbol/${assetType}/${row.symbol}`}
            onClick={(e) => e.stopPropagation()}
            className="text-[var(--aw-primary,var(--brand-text))] hover:underline"
          >
            {row.symbol}
          </Link>
        ),
      },
      {
        id: "name",
        key: "name",
        label: t("watchlistColName"),
        render: (row) => (
          <span className="block truncate" title={row.name}>
            {row.name}
          </span>
        ),
      },
      {
        id: "price",
        key: "price",
        label: t("watchlistColPrice"),
        render: (row) => <PriceText value={row.price} change={row.percentChange} />,
      },
      {
        id: "percentChange",
        key: "percentChange",
        label: t("watchlistColChg"),
        render: (row) => <ChangePct value={row.percentChange} />,
      },
      {
        id: "change",
        key: "change",
        label: t("constituentsColChange"),
        render: (row) =>
          row.change == null ? (
            <>—</>
          ) : (
            <ChangeAbs value={row.change} />
          ),
      },
      {
        id: "changeSpeed",
        key: "changeSpeed",
        label: t("constituentsColSpeed"),
        render: (row) =>
          row.changeSpeed == null ? (
            <>—</>
          ) : (
            <span
              className={
                row.changeSpeed >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"
              }
            >
              {fmtPct(row.changeSpeed)}
            </span>
          ),
      },
      {
        id: "volume",
        key: "volume",
        label: t("volume"),
        render: (row) => fmtCompact(row.volume, locale),
      },
      {
        id: "turnover",
        key: "turnover",
        label: t("turnover"),
        render: (row) => fmtCompact(row.turnover, locale),
      },
      {
        id: "turnoverRate",
        key: "turnoverRate",
        label: t("turnoverRate"),
        render: (row) => fmtPct(row.turnoverRate),
      },
      {
        id: "amplitude",
        key: "amplitude",
        label: t("amplitude"),
        render: (row) => fmtPct(row.amplitude),
      },
      {
        id: "volumeRatio",
        key: "volumeRatio",
        label: t("constituentsColVolumeRatio"),
        render: (row) => fmtNum(row.volumeRatio, locale),
      },
      {
        id: "peTtm",
        key: "peTtm",
        label: t("peTtm"),
        render: (row) =>
          row.peTtm && row.peTtm > 0 ? fmtNum(row.peTtm, locale) : "—",
      },
      {
        id: "pb",
        key: "pb",
        label: t("pbRatio"),
        render: (row) => (row.pb && row.pb > 0 ? fmtNum(row.pb, locale) : "—"),
      },
      {
        id: "dividendYieldTtm",
        key: "dividendYieldTtm",
        label: t("constituentsColDividendYield"),
        render: (row) => fmtPct(row.dividendYieldTtm),
      },
      {
        id: "dividendTtm",
        key: "dividendTtm",
        label: t("constituentsColDividend"),
        render: (row) => fmtNum(row.dividendTtm, locale),
      },
      {
        id: "payoutRatio",
        key: "payoutRatio",
        label: t("constituentsColPayout"),
        render: (row) => fmtPct(row.payoutRatio),
      },
      {
        id: "marketCap",
        key: "marketCap",
        label: t("constituentsColMarketCap"),
        render: (row) => fmtCompact(row.marketCap, locale),
      },
      {
        id: "circulatingMarketCap",
        key: "circulatingMarketCap",
        label: t("constituentsColCirculatingCap"),
        render: (row) => fmtCompact(row.circulatingMarketCap, locale),
      },
      {
        id: "open",
        key: "open",
        label: t("open"),
        render: (row) => fmtNum(row.open, locale),
      },
      {
        id: "prevClose",
        key: "prevClose",
        label: t("constituentsColPrevClose"),
        render: (row) => fmtNum(row.prevClose, locale),
      },
      {
        id: "high",
        key: "high",
        label: t("high"),
        render: (row) => fmtNum(row.high, locale),
      },
      {
        id: "low",
        key: "low",
        label: t("low"),
        render: (row) => fmtNum(row.low, locale),
      },
      {
        id: "bid",
        key: "bid",
        label: t("bid"),
        render: (row) => fmtNum(row.bid, locale),
      },
      {
        id: "ask",
        key: "ask",
        label: t("ask"),
        render: (row) => fmtNum(row.ask, locale),
      },
      {
        id: "bidVol",
        key: "bidVol",
        label: t("constituentsColBidVol"),
        render: (row) => fmtCompact(row.bidVol, locale),
      },
      {
        id: "askVol",
        key: "askVol",
        label: t("constituentsColAskVol"),
        render: (row) => fmtCompact(row.askVol, locale),
      },
    ],
    [t, locale, assetType],
  );
}
