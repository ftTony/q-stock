"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { useEquityCalendar } from "@/hooks/query/use-equity-calendar";
import {
  monthRangeContaining,
  utcDayString,
} from "@/lib/trading/equity-calendar-math";
import { formatNumber } from "@/lib/format-number";
import { fmtMoney } from "@/components/portfolio/format";

function shiftMonth(day: string, delta: number): string {
  const [y, m] = day.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return utcDayString(d);
}

function daysInMonthGrid(monthStart: string): string[] {
  const [y, m] = monthStart.split("-").map(Number);
  const first = new Date(Date.UTC(y!, m! - 1, 1));
  const startPad = (first.getUTCDay() + 6) % 7; // Mon=0
  const gridStart = new Date(first.getTime() - startPad * 86_400_000);
  const cells: string[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(utcDayString(new Date(gridStart.getTime() + i * 86_400_000)));
  }
  return cells;
}

export function EquityCalendar() {
  const t = useTranslations("portfolio");
  const locale = useLocale();
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);

  const today = utcDayString();
  const [cursorMonth, setCursorMonth] = useState(
    () => monthRangeContaining(today).start,
  );
  const [selected, setSelected] = useState(today);

  const month = monthRangeContaining(cursorMonth);
  const fetchFrom = utcDayString(
    new Date(Date.parse(`${month.start}T00:00:00.000Z`) - 14 * 86_400_000),
  );
  const fetchTo = utcDayString(
    new Date(Date.parse(`${month.end}T00:00:00.000Z`) + 14 * 86_400_000),
  );

  const query = useEquityCalendar(fetchFrom, fetchTo, signedIn);
  const snapshots = query.data?.snapshots ?? [];
  const pnlByDay = query.data?.pnlByDay ?? {};

  const snapByDay = useMemo(() => {
    return new Map(snapshots.map((s) => [s.asOfDate, s]));
  }, [snapshots]);

  const selectedSnap = snapByDay.get(selected);
  const selectedPnl = pnlByDay[selected] ?? null;
  const cells = daysInMonthGrid(month.start);
  const monthLabel = cursorMonth.slice(0, 7);

  function pnlClass(v: number | null | undefined) {
    if (v == null) return "text-[var(--muted)]";
    if (v > 0) return "text-[var(--up)]";
    if (v < 0) return "text-[var(--down)]";
    return "text-[var(--muted)]";
  }

  function fmtPnl(v: number | null | undefined) {
    if (v == null) return "—";
    const sign = v > 0 ? "+" : "";
    return `${sign}$${fmtMoney(v, locale)}`;
  }

  if (!signedIn) return null;

  return (
    <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-tight">
          {t("equityCalTitle")}
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="qt-btn qt-btn-ghost h-7 px-2 text-[12px]"
            onClick={() => {
              const next = shiftMonth(cursorMonth, -1);
              setCursorMonth(next);
              setSelected(next);
            }}
          >
            ‹
          </button>
          <span className="min-w-[5.5rem] text-center text-[12px] tabular-nums text-[var(--muted)]">
            {monthLabel}
          </span>
          <button
            type="button"
            className="qt-btn qt-btn-ghost h-7 px-2 text-[12px]"
            onClick={() => {
              const next = shiftMonth(cursorMonth, 1);
              setCursorMonth(next);
              setSelected(next);
            }}
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px text-center text-[10px] text-[var(--muted)]">
        {([0, 1, 2, 3, 4, 5, 6] as const).map((i) => (
          <div key={i} className="py-1">
            {t(`equityCalDow${i}` as "equityCalDow0")}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((day) => {
          const inMonth = day.startsWith(monthLabel);
          const pnl = pnlByDay[day];
          const has = snapByDay.has(day);
          const isSel = day === selected;
          const isToday = day === today;
          return (
            <button
              key={day}
              type="button"
              disabled={!inMonth}
              onClick={() => setSelected(day)}
              className={`flex min-h-[44px] flex-col items-center justify-center border px-0.5 py-1 text-[11px] tabular-nums ${
                isSel
                  ? "border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)]"
                  : "border-transparent hover:border-[var(--border)]"
              } ${!inMonth ? "pointer-events-none opacity-0" : ""} ${
                isToday && !isSel ? "bg-[var(--surface-2)]" : ""
              }`}
            >
              <span className="text-[var(--foreground)]">
                {Number(day.slice(8))}
              </span>
              <span
                className={`text-[10px] ${pnlClass(has ? (pnl ?? null) : null)}`}
              >
                {has
                  ? pnl == null
                    ? "·"
                    : `${pnl > 0 ? "+" : ""}${formatNumber(pnl, {
                        maximumFractionDigits: 0,
                        locale,
                      })}`
                  : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border border-[var(--border)] px-3 py-2 text-[12px]">
        <div className="flex justify-between gap-2">
          <span className="text-[var(--muted)]">{selected}</span>
          <span
            className={`font-medium tabular-nums ${pnlClass(selectedPnl)}`}
          >
            {fmtPnl(selectedPnl)}
          </span>
        </div>
        {selectedSnap ? (
          <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <dt className="text-[var(--muted)]">{t("equityCalEquity")}</dt>
            <dd className="text-right tabular-nums">
              ${fmtMoney(selectedSnap.equity, locale)}
            </dd>
            <dt className="text-[var(--muted)]">{t("equityCalCash")}</dt>
            <dd className="text-right tabular-nums">
              ${fmtMoney(selectedSnap.cashUsd, locale)}
            </dd>
            <dt className="text-[var(--muted)]">{t("equityCalPositions")}</dt>
            <dd className="text-right tabular-nums">
              ${fmtMoney(selectedSnap.positionsValueUsd, locale)}
            </dd>
          </dl>
        ) : (
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {query.isLoading ? t("equityCalLoading") : t("equityCalEmpty")}
          </p>
        )}
      </div>
    </div>
  );
}
