"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { ReplayRow } from "@/hooks/query/use-strategies";
import { formatDate } from "@/lib/format-number";

/**
 * Fixed min width so columns stay readable; parent scrolls horizontally on
 * narrow screens. Keep in sync with strategy-lab-skeletons HISTORY_COL.
 */
export const HISTORY_COL =
  "grid grid-cols-[minmax(6.5rem,1.2fr)_4rem_minmax(8.5rem,1.1fr)_3.5rem_4.25rem_4.25rem_4rem_3.75rem_3.5rem_3.25rem_5rem] items-center gap-x-2.5 px-3";

function formatLabDate(
  iso: string | Date | null | undefined,
  locale: string,
): string {
  if (!iso) return "—";
  const label = formatDate(iso, { locale });
  return label || "—";
}

function formatRange(
  from: string | Date | null | undefined,
  to: string | Date | null | undefined,
  locale: string,
): string {
  const a = formatLabDate(from, locale);
  const b = formatLabDate(to, locale);
  if (a === "—" && b === "—") return "—";
  return `${a} → ${b}`;
}

function fmtPct(n?: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  const s = `${n.toFixed(2)}%`;
  return n > 0 ? `+${s}` : s;
}

function fmtWinPct(n?: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${n.toFixed(1)}%`;
}

function fmtRatio(n?: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(2);
}

function statusTone(status: string): string {
  if (status === "done") {
    return "bg-[var(--brand-soft)] text-[var(--brand-text)]";
  }
  if (status === "failed") {
    return "bg-[color-mix(in_srgb,var(--down)_12%,transparent)] text-[var(--down)]";
  }
  return "bg-[var(--surface-2)] text-[var(--muted)]";
}

function tonePct(n?: number | null): string {
  if (typeof n !== "number" || !Number.isFinite(n)) {
    return "text-[var(--muted)]";
  }
  return n >= 0 ? "text-[var(--up)]" : "text-[var(--down)]";
}

export function StrategyLabHistoryHeader() {
  const t = useTranslations("strategies");
  return (
    <div
      className={`${HISTORY_COL} shrink-0 border-b border-[var(--border)] bg-[var(--surface-2)] py-2 text-[11px] font-medium text-[var(--muted)]`}
      role="row"
    >
      <span>{t("historyColStrategy")}</span>
      <span>{t("symbol")}</span>
      <span>{t("historyColRange")}</span>
      <span>{t("status")}</span>
      <span className="text-right">{t("historyColReturn")}</span>
      <span className="text-right">{t("historyColBuyHold")}</span>
      <span className="text-right">{t("historyColMaxDd")}</span>
      <span className="text-right">{t("historyColWinRate")}</span>
      <span className="text-right">{t("historyColSharpe")}</span>
      <span className="text-right">{t("historyColTrades")}</span>
      <span className="text-right">{t("historyColDate")}</span>
    </div>
  );
}

export function StrategyLabHistoryRow({ row }: { row: ReplayRow }) {
  const t = useTranslations("strategies");
  const locale = useLocale();
  const ret = row.result?.totalReturnPct;
  const bh = row.result?.buyHoldReturnPct;
  const dd = row.result?.maxDrawdownPct;
  const win = row.result?.winRate;
  const sharpe = row.result?.sharpeRatio;
  const trades = row.result?.tradeCount;
  const statusKey =
    row.status === "done"
      ? "statusDone"
      : row.status === "failed"
        ? "statusFailed"
        : row.status === "running"
          ? "statusRunning"
          : row.status === "pending"
            ? "statusPending"
            : null;
  const statusLabel = statusKey ? t(statusKey) : row.status;

  return (
    <li className="border-b border-[var(--border)] last:border-0">
      <Link
        href={`/strategies/${row.strategyId}?replayId=${row.id}`}
        className={`${HISTORY_COL} py-2.5 transition hover:bg-[var(--surface-2)]/70`}
      >
        <span className="min-w-0 truncate text-[13px] font-medium text-[var(--foreground)]">
          {row.strategyName?.trim() || "—"}
        </span>
        <span className="truncate font-medium tabular-nums text-[var(--foreground)]">
          {row.symbol}
        </span>
        <span className="truncate text-[11px] tabular-nums text-[var(--muted)]">
          {formatRange(row.rangeFrom, row.rangeTo, locale)}
        </span>
        <span>
          <span
            className={`inline-flex h-5 max-w-full items-center truncate rounded px-1.5 text-[10px] font-medium ${statusTone(row.status)}`}
          >
            {statusLabel}
          </span>
        </span>
        <span
          className={`text-right text-[12px] font-medium tabular-nums ${tonePct(ret)}`}
        >
          {fmtPct(ret)}
        </span>
        <span
          className={`text-right text-[12px] tabular-nums ${tonePct(bh)}`}
        >
          {fmtPct(bh)}
        </span>
        <span className="text-right text-[12px] tabular-nums text-[var(--muted)]">
          {typeof dd === "number" ? fmtPct(dd) : "—"}
        </span>
        <span className="text-right text-[12px] tabular-nums text-[var(--muted)]">
          {fmtWinPct(win)}
        </span>
        <span className="text-right text-[12px] tabular-nums text-[var(--muted)]">
          {fmtRatio(sharpe)}
        </span>
        <span className="text-right text-[12px] tabular-nums text-[var(--muted)]">
          {typeof trades === "number" ? trades : "—"}
        </span>
        <span className="text-right text-[11px] tabular-nums text-[var(--muted)]">
          {formatDate(row.createdAt, { locale })}
        </span>
      </Link>
    </li>
  );
}
