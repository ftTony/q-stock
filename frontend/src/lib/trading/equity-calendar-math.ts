export function utcDayString(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function prevUtcDay(yyyyMmDd: string): string {
  const t = Date.parse(`${yyyyMmDd}T00:00:00.000Z`);
  if (!Number.isFinite(t)) {
    throw new Error(`Invalid UTC day: ${yyyyMmDd}`);
  }
  return utcDayString(new Date(t - 86_400_000));
}

export function dayPnl(
  snapshots: Array<{ asOfDate: string; equity: number }>,
): Map<string, number | null> {
  const sorted = [...snapshots].sort((a, b) =>
    a.asOfDate < b.asOfDate ? -1 : a.asOfDate > b.asOfDate ? 1 : 0,
  );
  const byDay = new Map(sorted.map((s) => [s.asOfDate, s.equity]));
  const out = new Map<string, number | null>();
  for (const s of sorted) {
    const prev = prevUtcDay(s.asOfDate);
    const prevEq = byDay.get(prev);
    out.set(
      s.asOfDate,
      prevEq == null ? null : s.equity - prevEq,
    );
  }
  return out;
}

/** Sum non-null day pnls in [start, end] inclusive. */
export function sumPnlInRange(
  pnlMap: Map<string, number | null>,
  startInclusive: string,
  endInclusive: string,
): number {
  let sum = 0;
  for (const [day, v] of pnlMap) {
    if (day < startInclusive || day > endInclusive) continue;
    if (v == null) continue;
    sum += v;
  }
  return sum;
}

/** ISO week (UTC): Monday start … Sunday end containing `day`. */
export function isoWeekRangeContaining(day: string): {
  start: string;
  end: string;
} {
  const t = Date.parse(`${day}T00:00:00.000Z`);
  const d = new Date(t);
  const dow = d.getUTCDay(); // 0 Sun … 6 Sat
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  const mon = new Date(t + offsetToMon * 86_400_000);
  const sun = new Date(mon.getTime() + 6 * 86_400_000);
  return { start: utcDayString(mon), end: utcDayString(sun) };
}

export function yearRange(yyyy: number): { start: string; end: string } {
  return { start: `${yyyy}-01-01`, end: `${yyyy}-12-31` };
}

export function monthRangeContaining(day: string): {
  start: string;
  end: string;
} {
  const [y, m] = day.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(y!, m!, 0));
  return { start, end: utcDayString(last) };
}
