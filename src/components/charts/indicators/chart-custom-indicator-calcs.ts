/**
 * Pure helpers for custom klinecharts indicators (unit-testable).
 */

export type Bar = {
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export function trueRange(cur: Bar, prev: Bar | undefined): number {
  if (!prev) return cur.high - cur.low;
  return Math.max(
    cur.high - cur.low,
    Math.abs(cur.high - prev.close),
    Math.abs(cur.low - prev.close),
  );
}

export function wilderSmooth(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  if (values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = (prev * (period - 1) + values[i]) / period;
    out[i] = prev;
  }
  return out;
}

export function smaSeries(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function emaSeries(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function wmaSeries(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += values[i - period + 1 + j] * (j + 1);
    }
    out[i] = sum / denom;
  }
  return out;
}

export function atrSeries(bars: Bar[], period: number): (number | null)[] {
  const trs = bars.map((b, i) => trueRange(b, i > 0 ? bars[i - 1] : undefined));
  return wilderSmooth(trs, period);
}

export function typicalPrice(b: Bar): number {
  return (b.high + b.low + b.close) / 3;
}

export function stdevSeries(
  values: number[],
  period: number,
): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    const slice = values.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance =
      slice.reduce((s, v) => s + (v - mean) ** 2, 0) / period;
    out[i] = Math.sqrt(variance);
  }
  return out;
}

export function rsiSeries(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] =
    avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] =
      avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function hmaFromWma(values: number[], period: number): (number | null)[] {
  const half = Math.max(1, Math.floor(period / 2));
  const sqrtP = Math.max(1, Math.floor(Math.sqrt(period)));
  const wmaHalf = wmaSeries(values, half);
  const wmaFull = wmaSeries(values, period);
  const raw = values.map((_, i) => {
    const a = wmaHalf[i];
    const b = wmaFull[i];
    if (a == null || b == null) return null;
    return 2 * a - b;
  });
  const compact = raw.map((v) => (v == null ? 0 : v));
  const hma = wmaSeries(compact, sqrtP);
  return hma.map((v, i) => (raw[i] == null ? null : v));
}

/** Least-squares MA (endpoint of linear regression over `period`). */
export function lsmaSeries(
  values: number[],
  period: number,
): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  const n = Math.max(2, period);
  const xMean = (n - 1) / 2;
  let sumX2 = 0;
  for (let x = 0; x < n; x++) sumX2 += (x - xMean) ** 2;
  for (let i = n - 1; i < values.length; i++) {
    let sumY = 0;
    let sumXy = 0;
    for (let j = 0; j < n; j++) {
      const y = values[i - n + 1 + j];
      sumY += y;
      sumXy += (j - xMean) * y;
    }
    const yMean = sumY / n;
    const slope = sumX2 === 0 ? 0 : sumXy / sumX2;
    const intercept = yMean - slope * xMean;
    out[i] = intercept + slope * (n - 1);
  }
  return out;
}

/** Wilder ASI (Accumulation Swing Index) — cumulative SI. */
export function asiSeries(bars: Bar[], limit = 3): (number | null)[] {
  const out: (number | null)[] = Array(bars.length).fill(null);
  if (bars.length < 2) return out;
  let asi = 0;
  out[0] = 0;
  for (let i = 1; i < bars.length; i++) {
    const cur = bars[i];
    const prev = bars[i - 1];
    const a = Math.abs(cur.high - prev.close);
    const b = Math.abs(cur.low - prev.close);
    const c = Math.abs(cur.high - prev.low);
    const d = Math.abs(prev.close - prev.open);
    let r: number;
    if (a >= b && a >= c) r = a + 0.5 * b + 0.25 * d;
    else if (b >= a && b >= c) r = b + 0.5 * a + 0.25 * d;
    else r = c + 0.25 * d;
    const e = cur.close - prev.close;
    const f = cur.close - cur.open;
    const g = prev.close - prev.open;
    const x = e + 0.5 * f + g;
    const k = Math.max(a, b);
    const si = r === 0 ? 0 : (50 * x) / r * (k / Math.max(limit, 1e-9));
    asi += si;
    out[i] = asi;
  }
  return out;
}

/**
 * Chop Zone–style reading: close vs EMA, ATR-scaled into ≈[-100, 100].
 * Descriptive regime aid (not an entry signal).
 */
export function chopZoneSeries(
  bars: Bar[],
  emaPeriod = 34,
  atrPeriod = 14,
): (number | null)[] {
  const closes = bars.map((b) => b.close);
  const ema = emaSeries(closes, emaPeriod);
  const atr = atrSeries(bars, atrPeriod);
  return bars.map((_, i) => {
    if (ema[i] == null || atr[i] == null || !(atr[i]! > 0)) return null;
    const raw = (100 * (closes[i] - ema[i]!)) / (3 * atr[i]!);
    return Math.max(-100, Math.min(100, raw));
  });
}

/** Close-to-close historical volatility (% annualized, 252). */
export function hvCloseToCloseSeries(
  closes: number[],
  period: number,
  tradingDays = 252,
): (number | null)[] {
  const out: (number | null)[] = Array(closes.length).fill(null);
  const n = Math.max(2, period);
  const logRet: (number | null)[] = Array(closes.length).fill(null);
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) {
      logRet[i] = Math.log(closes[i] / closes[i - 1]);
    }
  }
  for (let i = n; i < closes.length; i++) {
    const slice: number[] = [];
    for (let j = i - n + 1; j <= i; j++) {
      const r = logRet[j];
      if (r == null) {
        slice.length = 0;
        break;
      }
      slice.push(r);
    }
    if (slice.length !== n) continue;
    const mean = slice.reduce((a, b) => a + b, 0) / n;
    const variance =
      slice.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    out[i] = Math.sqrt(variance) * Math.sqrt(tradingDays) * 100;
  }
  return out;
}

/**
 * Bar-estimated volume delta: +volume on up closes, −volume on down.
 * Not true bid/ask delta — OHLCV proxy only.
 */
export function volumeDeltaSeries(bars: Bar[]): (number | null)[] {
  return bars.map((b) => {
    const vol = Number(b.volume ?? 0);
    if (!(vol >= 0) || !Number.isFinite(vol)) return null;
    if (b.close > b.open) return vol;
    if (b.close < b.open) return -vol;
    return 0;
  });
}

/** Cumulative sum of {@link volumeDeltaSeries}. */
export function cvdSeries(bars: Bar[]): (number | null)[] {
  const deltas = volumeDeltaSeries(bars);
  const out: (number | null)[] = Array(bars.length).fill(null);
  let sum = 0;
  let started = false;
  for (let i = 0; i < deltas.length; i++) {
    const d = deltas[i];
    if (d == null) continue;
    sum += d;
    started = true;
    out[i] = sum;
  }
  if (!started) return out;
  return out;
}

/** Garman–Klass OHLC historical volatility (% annualized, 252). */
export function hvOhlcSeries(
  bars: Bar[],
  period: number,
  tradingDays = 252,
): (number | null)[] {
  const out: (number | null)[] = Array(bars.length).fill(null);
  const n = Math.max(2, period);
  const gk: (number | null)[] = bars.map((b) => {
    if (!(b.high > 0 && b.low > 0 && b.open > 0 && b.close > 0)) return null;
    if (!(b.high >= b.low)) return null;
    const hl = Math.log(b.high / b.low);
    const co = Math.log(b.close / b.open);
    return 0.5 * hl * hl - (2 * Math.log(2) - 1) * co * co;
  });
  for (let i = n - 1; i < bars.length; i++) {
    let sum = 0;
    let ok = true;
    for (let j = i - n + 1; j <= i; j++) {
      const v = gk[j];
      if (v == null || !(v >= 0)) {
        ok = false;
        break;
      }
      sum += v;
    }
    if (!ok) continue;
    out[i] = Math.sqrt(sum / n) * Math.sqrt(tradingDays) * 100;
  }
  return out;
}
