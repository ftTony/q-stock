"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { ChangePct, PriceText } from "@/components/market/price";
import { displayName } from "@/lib/market-names";
import { formatCompactAmount, formatNumber } from "@/lib/format-number";
import type {
  ScreenerMarket,
  ScreenerRow,
  ScreenerSortField,
} from "@/lib/market/screener-model";
import { DEFAULT_COLUMNS, type ScreenerColumn } from "./screener-columns";

export type ScreenerColumnDef = {
  id: string;
  key: ScreenerSortField;
  label: string;
  align: "left" | "right";
  format: ScreenerColumn["format"];
  render: (row: ScreenerRow) => ReactNode;
};

const changeColor = (value: number) =>
  value > 0
    ? "text-[#e5484d]"
    : value < 0
      ? "text-[#30a46c]"
      : "text-[var(--muted)]";

/** Cell content; the surrounding <td> owns the fixed width and nowrap. */
function renderCell(
  row: ScreenerRow,
  def: ScreenerColumnDef,
  locale: string,
  market: ScreenerMarket,
): ReactNode {
  if (def.format === "symbol") {
    const href = `/symbol/${market}/${encodeURIComponent(row.symbol)}`;
    return (
      <Link
        href={href}
        // The row owns navigation too; avoid a second router.push on this click.
        onClick={(event) => event.stopPropagation()}
        className="block truncate no-underline hover:underline"
      >
        <span className="font-semibold text-[var(--foreground)]">
          {row.symbol}
        </span>
      </Link>
    );
  }
  if (def.format === "name") {
    const name = displayName(row.symbol, market, row.name, locale);
    return (
      <span className="block truncate" title={name}>
        {name}
      </span>
    );
  }

  const value = row[def.key as keyof ScreenerRow] as number | undefined;
  if (value == null || !Number.isFinite(value)) {
    return <span className="text-[var(--muted)]">—</span>;
  }

  switch (def.format) {
    case "price":
      return <PriceText value={value} change={row.percentChange ?? 0} />;
    case "changePct":
      return <ChangePct value={value} />;
    case "change":
      return (
        <span className={`tabular-nums ${changeColor(value)}`}>
          {value > 0 ? "+" : ""}
          {formatNumber(value, {
            locale,
            maximumFractionDigits: 3,
            minimumFractionDigits: 2,
          })}
        </span>
      );
    case "plain":
      return (
        <span className="tabular-nums">
          {formatNumber(value, {
            locale,
            maximumFractionDigits: 3,
            minimumFractionDigits: 2,
          })}
        </span>
      );
    case "integer":
      return (
        <span className="tabular-nums text-[var(--muted)]">
          {formatNumber(value, { locale, maximumFractionDigits: 0 })}
        </span>
      );
    case "cap":
      // Column stores 亿 (1e8 currency units); format in raw currency so
      // zh locales read 万亿 and en locales read T / B.
      return (
        <span className="tabular-nums text-[var(--muted)]">
          {formatCompactAmount(value * 1e8, { locale, empty: "—" })}
        </span>
      );
    case "compact":
      return (
        <span className="tabular-nums text-[var(--muted)]">
          {formatCompactAmount(value, { locale, empty: "—" })}
        </span>
      );
    case "percent":
      return (
        <span className={`tabular-nums ${changeColor(value)}`}>
          {value > 0 ? "+" : ""}
          {formatNumber(value, { locale, maximumFractionDigits: 2 })}%
        </span>
      );
    case "ratio":
    case "pe":
      return (
        <span className="tabular-nums text-[var(--muted)]">
          {formatNumber(value, { locale, maximumFractionDigits: 2 })}
        </span>
      );
    default:
      return (
        <span className="tabular-nums">{formatNumber(value, { locale })}</span>
      );
  }
}

/**
 * Column definitions are memoized on locale / market only — never rebuilt on
 * scroll, resize or drag renders (the virtual window commits synchronously).
 */
export function useScreenerColumns(market: ScreenerMarket): ScreenerColumnDef[] {
  const t = useTranslations("symbol");
  const locale = useLocale();

  return useMemo<ScreenerColumnDef[]>(
    () =>
      DEFAULT_COLUMNS.map((col) => {
        const def: ScreenerColumnDef = {
          id: col.key,
          key: col.key,
          label: t(col.labelKey),
          align: col.align,
          format: col.format,
          render: (row) => renderCell(row, def, locale, market),
        };
        return def;
      }),
    [t, locale, market],
  );
}
