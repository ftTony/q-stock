/**
 * Bands / trail stops: Predictive Ranges, Chandelier Exit,
 * Chande Kroll Stop, Williams Alligator.
 */

import {
  atrSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

function smma(values: number[], period: number): (number | null)[] {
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

function shiftForward(
  series: (number | null)[],
  bars: number,
): (number | null)[] {
  if (bars <= 0) return series;
  const out: (number | null)[] = Array(series.length).fill(null);
  for (let i = 0; i < series.length - bars; i++) {
    out[i + bars] = series[i];
  }
  return out;
}

export function registerCustomIndicatorsPartD(register: RegisterIndicator) {
  register({
    name: "PREDRANGE",
    shortName: "PR",
    series: "price",
    calcParams: [50, 6, 1, 2, 3],
    figures: [
      { key: "mid", title: "MID: ", type: "line" },
      { key: "u1", title: "U1: ", type: "line" },
      { key: "l1", title: "L1: ", type: "line" },
      { key: "u2", title: "U2: ", type: "line" },
      { key: "l2", title: "L2: ", type: "line" },
      { key: "u3", title: "U3: ", type: "line" },
      { key: "l3", title: "L3: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      // Simplified predictive ranges: smoothed mid ± ATR * multiples.
      const avgP = Number(indicator.calcParams[0]) || 50;
      const atrP = Number(indicator.calcParams[1]) || 6;
      const m1 = Number(indicator.calcParams[2]) || 1;
      const m2 = Number(indicator.calcParams[3]) || 2;
      const m3 = Number(indicator.calcParams[4]) || 3;
      const mid = smma(
        dataList.map((d) => d.close),
        avgP,
      );
      const atr = atrSeries(dataList, atrP);
      return dataList.map((_, i) => {
        if (mid[i] == null || atr[i] == null) return {};
        const a = atr[i]!;
        const m = mid[i]!;
        return {
          mid: m,
          u1: m + m1 * a,
          l1: m - m1 * a,
          u2: m + m2 * a,
          l2: m - m2 * a,
          u3: m + m3 * a,
          l3: m - m3 * a,
        };
      });
    },
  });

  register({
    name: "CHANDELIER",
    shortName: "CE",
    series: "price",
    calcParams: [22, 3],
    figures: [
      { key: "long", title: "LONG: ", type: "line" },
      { key: "short", title: "SHORT: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 22;
      const mult = Number(indicator.calcParams[1]) || 3;
      const atr = atrSeries(dataList, period);
      return dataList.map((_, i) => {
        if (i < period - 1 || atr[i] == null) return {};
        const slice = dataList.slice(i - period + 1, i + 1);
        const hh = Math.max(...slice.map((d) => d.high));
        const ll = Math.min(...slice.map((d) => d.low));
        return {
          long: hh - mult * atr[i]!,
          short: ll + mult * atr[i]!,
        };
      });
    },
  });

  register({
    name: "CKSTOP",
    shortName: "CKS",
    series: "price",
    calcParams: [10, 1, 9],
    figures: [
      { key: "long", title: "LONG: ", type: "line" },
      { key: "short", title: "SHORT: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      // Chande Kroll: first stops over p, then stop = extreme of first stops over q.
      const p = Number(indicator.calcParams[0]) || 10;
      const x = Number(indicator.calcParams[1]) || 1;
      const q = Number(indicator.calcParams[2]) || 9;
      const atr = atrSeries(dataList, p);
      const firstHigh: (number | null)[] = dataList.map((_, i) => {
        if (i < p - 1 || atr[i] == null) return null;
        const slice = dataList.slice(i - p + 1, i + 1);
        return Math.max(...slice.map((d) => d.high)) - x * atr[i]!;
      });
      const firstLow: (number | null)[] = dataList.map((_, i) => {
        if (i < p - 1 || atr[i] == null) return null;
        const slice = dataList.slice(i - p + 1, i + 1);
        return Math.min(...slice.map((d) => d.low)) + x * atr[i]!;
      });
      return dataList.map((_, i) => {
        if (i < p + q - 2) return {};
        const hs = firstHigh.slice(i - q + 1, i + 1).filter((v) => v != null);
        const ls = firstLow.slice(i - q + 1, i + 1).filter((v) => v != null);
        if (!hs.length || !ls.length) return {};
        return {
          short: Math.min(...(hs as number[])),
          long: Math.max(...(ls as number[])),
        };
      });
    },
  });

  register({
    name: "ALLIGATOR",
    shortName: "ALLIGATOR",
    series: "price",
    calcParams: [13, 8, 8, 5, 5, 3],
    figures: [
      { key: "jaw", title: "JAW: ", type: "line" },
      { key: "teeth", title: "TEETH: ", type: "line" },
      { key: "lips", title: "LIPS: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const jawP = Number(indicator.calcParams[0]) || 13;
      const jawShift = Number(indicator.calcParams[1]) || 8;
      const teethP = Number(indicator.calcParams[2]) || 8;
      const teethShift = Number(indicator.calcParams[3]) || 5;
      const lipsP = Number(indicator.calcParams[4]) || 5;
      const lipsShift = Number(indicator.calcParams[5]) || 3;
      const median = dataList.map((d) => (d.high + d.low) / 2);
      const jaw = shiftForward(smma(median, jawP), jawShift);
      const teeth = shiftForward(smma(median, teethP), teethShift);
      const lips = shiftForward(smma(median, lipsP), lipsShift);
      return dataList.map((_, i) => {
        const row: Record<string, number> = {};
        if (jaw[i] != null) row.jaw = jaw[i]!;
        if (teeth[i] != null) row.teeth = teeth[i]!;
        if (lips[i] != null) row.lips = lips[i]!;
        return row;
      });
    },
  });
}
