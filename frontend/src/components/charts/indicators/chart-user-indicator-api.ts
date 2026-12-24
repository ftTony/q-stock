/**
 * Fixed helper API injected into custom indicator scripts.
 * Users compose with these — not a free-form quant IDE.
 */

import type { UserBar } from "@/components/charts/indicators/chart-user-indicator-runtime";

export type NumSeries = (number | null)[];

function len(values: number[]): number {
  return values.length;
}

function sma(values: number[], period: number): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const out: NumSeries = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= n) sum -= values[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

function ema(values: number[], period: number): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const out: NumSeries = Array(values.length).fill(null);
  if (values.length < n) return out;
  const k = 2 / (n + 1);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  let prev = sum / n;
  out[n - 1] = prev;
  for (let i = n; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function highest(values: number[], period: number): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const out: NumSeries = Array(values.length).fill(null);
  for (let i = n - 1; i < values.length; i++) {
    let h = values[i - n + 1];
    for (let j = i - n + 2; j <= i; j++) h = Math.max(h, values[j]);
    out[i] = h;
  }
  return out;
}

function lowest(values: number[], period: number): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const out: NumSeries = Array(values.length).fill(null);
  for (let i = n - 1; i < values.length; i++) {
    let l = values[i - n + 1];
    for (let j = i - n + 2; j <= i; j++) l = Math.min(l, values[j]);
    out[i] = l;
  }
  return out;
}

function change(values: number[], period = 1): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const out: NumSeries = Array(values.length).fill(null);
  for (let i = n; i < values.length; i++) {
    out[i] = values[i] - values[i - n];
  }
  return out;
}

function roc(values: number[], period: number): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const out: NumSeries = Array(values.length).fill(null);
  for (let i = n; i < values.length; i++) {
    const base = values[i - n];
    out[i] = base === 0 ? null : ((values[i] - base) / base) * 100;
  }
  return out;
}

function atr(bars: UserBar[], period: number): NumSeries {
  const n = Math.max(1, Math.floor(period));
  const trs: number[] = bars.map((b, i) => {
    if (i === 0) return b.high - b.low;
    const prev = bars[i - 1].close;
    return Math.max(
      b.high - b.low,
      Math.abs(b.high - prev),
      Math.abs(b.low - prev),
    );
  });
  return sma(trs, n);
}

function lines(
  bars: UserBar[],
  seriesMap: Record<string, NumSeries | number[]>,
): Array<Record<string, number>> {
  return bars.map((_, i) => {
    const row: Record<string, number> = {};
    for (const [key, series] of Object.entries(seriesMap)) {
      const v = series[i];
      if (v != null && Number.isFinite(v)) row[key] = v as number;
    }
    return row;
  });
}

/** Public helpers available as the second `api` argument to user `calc`. */
export function createUserIndicatorApi() {
  return {
    close: (bars: UserBar[]) => bars.map((b) => b.close),
    open: (bars: UserBar[]) => bars.map((b) => b.open),
    high: (bars: UserBar[]) => bars.map((b) => b.high),
    low: (bars: UserBar[]) => bars.map((b) => b.low),
    volume: (bars: UserBar[]) => bars.map((b) => Number(b.volume) || 0),
    hl2: (bars: UserBar[]) => bars.map((b) => (b.high + b.low) / 2),
    hlc3: (bars: UserBar[]) =>
      bars.map((b) => (b.high + b.low + b.close) / 3),
    sma,
    ema,
    highest,
    lowest,
    change,
    roc,
    atr,
    lines,
    /** @deprecated use lines */
    len,
  };
}

export type UserIndicatorApi = ReturnType<typeof createUserIndicatorApi>;
