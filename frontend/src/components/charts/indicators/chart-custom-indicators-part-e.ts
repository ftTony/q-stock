/**
 * Other classics: StdErr, SEB, Vol Index, RCI, Typical Price,
 * Majority Rule, AC, Trend Intensity Index.
 */

import {
  smaSeries,
  stdevSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

function linregValue(values: number[], end: number, period: number): number | null {
  if (end < period - 1) return null;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < period; i++) {
    const x = i;
    const y = values[end - period + 1 + i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  const n = period;
  const den = n * sumXX - sumX * sumX;
  if (den === 0) return sumY / n;
  const slope = (n * sumXY - sumX * sumY) / den;
  const intercept = (sumY - slope * sumX) / n;
  return intercept + slope * (period - 1);
}

function spearmanRci(closes: number[], end: number, period: number): number | null {
  if (end < period - 1) return null;
  const slice = closes.slice(end - period + 1, end + 1);
  const priceOrder = slice
    .map((v, i) => ({ v, i }))
    .sort((a, b) => a.v - b.v || a.i - b.i);
  const priceRank = Array(period).fill(0);
  priceOrder.forEach((item, rank) => {
    priceRank[item.i] = rank + 1;
  });
  let sumD2 = 0;
  for (let i = 0; i < period; i++) {
    const d = priceRank[i] - (i + 1);
    sumD2 += d * d;
  }
  const n = period;
  return (1 - (6 * sumD2) / (n * (n * n - 1))) * 100;
}

export function registerCustomIndicatorsPartE(register: RegisterIndicator) {
  register({
    name: "STDERR",
    shortName: "StdErr",
    series: "normal",
    calcParams: [20],
    figures: [{ key: "stderr", title: "SE: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const p = Number(indicator.calcParams[0]) || 20;
      const closes = dataList.map((d) => d.close);
      const sd = stdevSeries(closes, p);
      return dataList.map((_, i) => {
        if (sd[i] == null) return {};
        return { stderr: sd[i]! / Math.sqrt(p) };
      });
    },
  });

  register({
    name: "SEB",
    shortName: "SEB",
    series: "price",
    calcParams: [20, 2],
    figures: [
      { key: "mid", title: "MID: ", type: "line" },
      { key: "upper", title: "UP: ", type: "line" },
      { key: "lower", title: "LOW: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const p = Number(indicator.calcParams[0]) || 20;
      const mult = Number(indicator.calcParams[1]) || 2;
      const closes = dataList.map((d) => d.close);
      const sd = stdevSeries(closes, p);
      return dataList.map((_, i) => {
        const mid = linregValue(closes, i, p);
        if (mid == null || sd[i] == null) return {};
        const se = sd[i]! / Math.sqrt(p);
        return {
          mid,
          upper: mid + mult * se,
          lower: mid - mult * se,
        };
      });
    },
  });

  register({
    name: "VOLINDEX",
    shortName: "VI",
    series: "normal",
    calcParams: [20],
    figures: [{ key: "vi", title: "VI: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      // Volatility index ≈ 100 · StdDev / SMA (percent of mean).
      const p = Number(indicator.calcParams[0]) || 20;
      const closes = dataList.map((d) => d.close);
      const sd = stdevSeries(closes, p);
      const ma = smaSeries(closes, p);
      return dataList.map((_, i) => {
        if (sd[i] == null || ma[i] == null || ma[i] === 0) return {};
        return { vi: (100 * sd[i]!) / ma[i]! };
      });
    },
  });

  register({
    name: "RCI",
    shortName: "RCI",
    series: "normal",
    calcParams: [9],
    figures: [{ key: "rci", title: "RCI: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const p = Number(indicator.calcParams[0]) || 9;
      const closes = dataList.map((d) => d.close);
      return dataList.map((_, i) => {
        const rci = spearmanRci(closes, i, p);
        return rci == null ? {} : { rci };
      });
    },
  });

  register({
    name: "TYPPRICE",
    shortName: "TP",
    series: "price",
    calcParams: [],
    figures: [{ key: "tp", title: "TP: ", type: "line" }],
    calc: (dataList: KLine[]) =>
      dataList.map((d) => ({
        tp: (d.high + d.low + d.close) / 3,
      })),
  });

  register({
    name: "MAJORITY",
    shortName: "MAJ",
    series: "normal",
    calcParams: [14],
    figures: [{ key: "maj", title: "MAJ: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const p = Number(indicator.calcParams[0]) || 14;
      return dataList.map((_, i) => {
        if (i < p - 1) return {};
        let up = 0;
        for (let j = i - p + 1; j <= i; j++) {
          if (dataList[j].close > dataList[j].open) up += 1;
        }
        return { maj: (up / p) * 100 };
      });
    },
  });

  register({
    name: "AC",
    shortName: "AC",
    series: "normal",
    calcParams: [5, 34, 5],
    figures: [{ key: "ac", title: "AC: ", type: "bar" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fast = Number(indicator.calcParams[0]) || 5;
      const slow = Number(indicator.calcParams[1]) || 34;
      const sig = Number(indicator.calcParams[2]) || 5;
      const mid = dataList.map((d) => (d.high + d.low) / 2);
      const smaFast = smaSeries(mid, fast);
      const smaSlow = smaSeries(mid, slow);
      const ao = mid.map((_, i) => {
        if (smaFast[i] == null || smaSlow[i] == null) return null;
        return smaFast[i]! - smaSlow[i]!;
      });
      const aoFilled = ao.map((v) => v ?? 0);
      const aoSma = smaSeries(aoFilled, sig);
      return dataList.map((_, i) => {
        if (ao[i] == null || aoSma[i] == null) return {};
        return { ac: ao[i]! - aoSma[i]! };
      });
    },
  });

  register({
    name: "TII",
    shortName: "TII",
    series: "normal",
    calcParams: [30, 60],
    figures: [{ key: "tii", title: "TII: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const major = Number(indicator.calcParams[0]) || 30;
      const minor = Number(indicator.calcParams[1]) || 60;
      const closes = dataList.map((d) => d.close);
      const soft = smaSeries(closes, major);
      const diffs = closes.map((c, i) =>
        soft[i] == null ? null : c - soft[i]!,
      );
      return dataList.map((_, i) => {
        if (i < major + minor - 2) return {};
        let up = 0;
        let down = 0;
        let count = 0;
        for (let j = i - minor + 1; j <= i; j++) {
          const d = diffs[j];
          if (d == null) continue;
          count += 1;
          if (d > 0) up += d;
          else down -= d;
        }
        if (count < minor || up + down === 0) return {};
        return { tii: (100 * up) / (up + down) };
      });
    },
  });
}
