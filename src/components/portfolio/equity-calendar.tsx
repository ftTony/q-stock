"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/lib/auth/react";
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
  const monthLabel = cursorMonth.slice(0, 7);
  /** Drop leading/trailing weeks with no in-month days (avoids a blank bottom row). */
  const cells = useMemo(() => {
    const all = daysInMonthGrid(month.start);
    const weeks: string[][] = [];
    for (let w = 0; w < 6; w++) {
      const week = all.slice(w * 7, w * 7 + 7);
      if (week.some((d) => d.startsWith(monthLabel))) weeks.push(week);
    }
    return weeks.flat();
  }, [month.start, monthLabel]);

  function pnlClass(v: number | null | undefined) {
    if (v == null) return "text-[var(--muted)]";
    if (v > 0) return "text-[var(--up)]";
    if (v < 0) return "text-[var(--down)]";
    return "text-[var(--muted)]";
  }

  /** P/L wash strong enough to scan at a glance vs empty / flat days. */
  function pnlWash(
    v: number | null | undefined,
    opts: { selected?: boolean; today?: boolean } = {},
  ) {
    const { selected, today } = opts;
    if (selected) {
      if (v != null && v > 0) {
        return "bg-[color-mix(in_srgb,var(--up)_28%,var(--panel))] ring-1 ring-inset ring-[var(--brand)]";
      }
      if (v != null && v < 0) {
        return "bg-[color-mix(in_srgb,var(--down)_28%,var(--panel))] ring-1 ring-inset ring-[var(--brand)]";
      }
      return "bg-[color-mix(in_srgb,var(--brand)_12%,var(--panel))] ring-1 ring-inset ring-[var(--brand)]";
    }
    if (v != null && v > 0) {
      return "bg-[color-mix(in_srgb,var(--up)_22%,var(--panel))] hover:bg-[color-mix(in_srgb,var(--up)_30%,var(--panel))]";
    }
    if (v != null && v < 0) {
      return "bg-[color-mix(in_srgb,var(--down)_22%,var(--panel))] hover:bg-[color-mix(in_srgb,var(--down)_30%,var(--panel))]";
    }
    // Flat / no P/L: white panel — clear contrast against tinted days.
    if (today) {
      return "bg-[color-mix(in_srgb,var(--foreground)_5%,var(--panel))] hover:bg-[color-mix(in_srgb,var(--foreground)_8%,var(--panel))]";
    }
    return "bg-[var(--panel)] hover:bg-[color-mix(in_srgb,var(--foreground)_4%,var(--panel))]";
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

      {/* Calendar + day strip = one instrument; detail is footer, not a second card. */}
      <div className="border border-[var(--border)]">
        <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-2)] text-center text-[12px] text-[var(--muted)]">
          {([0, 1, 2, 3, 4, 5, 6] as const).map((i) => (
            <div key={i} className="py-2.5 font-medium tracking-wide">
              {t(`equityCalDow${i}` as "equityCalDow0")}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px bg-[var(--border)]">
          {cells.map((day) => {
            const inMonth = day.startsWith(monthLabel);
            const pnl = pnlByDay[day];
            const has = snapByDay.has(day);
            const isSel = day === selected;
            const isToday = day === today;
            const pnlLabel = !has
              ? "\u00A0"
              : pnl == null
                ? "·"
                : `${pnl > 0 ? "+" : ""}${formatNumber(pnl, {
                    maximumFractionDigits: 0,
                    locale,
                  })}`;
            if (!inMonth) {
              return (
                <div
                  key={day}
                  className="h-12 bg-[var(--surface-2)]"
                  aria-hidden
                />
              );
            }
            const dayPnl = has ? (pnl ?? null) : null;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelected(day)}
                className={`flex h-12 flex-col items-center justify-start gap-0.5 px-0.5 pt-1.5 leading-none tabular-nums ${pnlWash(
                  dayPnl,
                  { selected: isSel, today: isToday },
                )}`}
              >
                <span className="text-[13px] font-medium text-[var(--foreground)]">
                  {Number(day.slice(8))}
                </span>
                <span
                  className={`h-4 w-full truncate text-[11px] leading-4 ${pnlClass(
                    has ? (pnl ?? null) : null,
                  )}`}
                >
                  {pnlLabel}
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-[var(--border)] bg-[var(--panel)] px-3 py-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13px] font-medium tabular-nums text-[var(--foreground)]">
              {selected}
            </span>
            <span
              className={`text-[13px] font-semibold tabular-nums ${pnlClass(selectedPnl)}`}
            >
              {fmtPnl(selectedPnl)}
            </span>
          </div>
          {selectedSnap ? (
            <div className="mt-2 grid grid-cols-3 gap-3">
              <div className="min-w-0">
                <div className="text-[11px] leading-none text-[var(--muted)]">
                  {t("equityCalEquity")}
                </div>
                <div className="mt-1 truncate text-[13px] font-semibold tabular-nums">
                  ${fmtMoney(selectedSnap.equity, locale)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] leading-none text-[var(--muted)]">
                  {t("equityCalCash")}
                </div>
                <div className="mt-1 truncate text-[13px] font-semibold tabular-nums">
                  ${fmtMoney(selectedSnap.cashUsd, locale)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] leading-none text-[var(--muted)]">
                  {t("equityCalPositions")}
                </div>
                <div className="mt-1 truncate text-[13px] font-semibold tabular-nums">
                  ${fmtMoney(selectedSnap.positionsValueUsd, locale)}
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-[12px] leading-snug text-[var(--muted)]">
              {query.isLoading ? t("equityCalLoading") : t("equityCalEmpty")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
