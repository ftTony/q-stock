/**
 * Custom klinecharts templates — ATR through Envelope (part A).
 */

import {
  atrSeries,
  emaSeries,
  hmaFromWma,
  typicalPrice,
  trueRange,
  wmaSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

function barsOf(dataList: KLine[]): Bar[] {
  return dataList;
}

export function registerCustomIndicatorsPartA(register: RegisterIndicator) {
  register({
    name: "ATR",
    shortName: "ATR",
    calcParams: [14],
    figures: [{ key: "atr", title: "ATR: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 14;
      const atr = atrSeries(barsOf(dataList), period);
      return atr.map((v) => (v == null ? {} : { atr: v }));
    },
  });

  register({
    name: "KELTNER",
    shortName: "KC",
    series: "price",
    calcParams: [20, 10, 2],
    figures: [
      { key: "mid", title: "MID: ", type: "line" },
      { key: "upper", title: "UP: ", type: "line" },
      { key: "lower", title: "DN: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const emaP = Number(indicator.calcParams[0]) || 20;
      const atrP = Number(indicator.calcParams[1]) || 10;
      const mult = Number(indicator.calcParams[2]) || 2;
      const closes = dataList.map((d) => d.close);
      const mid = emaSeries(closes, emaP);
      const atr = atrSeries(barsOf(dataList), atrP);
      return dataList.map((_, i) => {
        if (mid[i] == null || atr[i] == null) return {};
        return {
          mid: mid[i],
          upper: mid[i]! + mult * atr[i]!,
          lower: mid[i]! - mult * atr[i]!,
        };
      });
    },
  });

  register({
    name: "DONCHIAN",
    shortName: "DC",
    series: "price",
    calcParams: [20],
    figures: [
      { key: "upper", title: "UP: ", type: "line" },
      { key: "mid", title: "MID: ", type: "line" },
      { key: "lower", title: "DN: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      return dataList.map((_, i) => {
        if (i < period - 1) return {};
        const slice = dataList.slice(i - period + 1, i + 1);
        const upper = Math.max(...slice.map((d) => d.high));
        const lower = Math.min(...slice.map((d) => d.low));
        return { upper, lower, mid: (upper + lower) / 2 };
      });
    },
  });

  register({
    name: "VWAP",
    shortName: "VWAP",
    series: "price",
    figures: [{ key: "vwap", title: "VWAP: ", type: "line" }],
    calc: (dataList: KLine[]) => {
      let cumPv = 0;
      let cumV = 0;
      return dataList.map((d) => {
        const tp = typicalPrice(d);
        const vol = Number(d.volume) || 0;
        cumPv += tp * vol;
        cumV += vol;
        if (cumV <= 0) return {};
        return { vwap: cumPv / cumV };
      });
    },
  });

  register({
    name: "SUPERTREND",
    shortName: "ST",
    series: "price",
    calcParams: [10, 3],
    figures: [{ key: "st", title: "ST: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 10;
      const mult = Number(indicator.calcParams[1]) || 3;
      const atr = atrSeries(barsOf(dataList), period);
      const out: Array<{ st?: number }> = [];
      let prevSt: number | null = null;
      let dir = 1;
      for (let i = 0; i < dataList.length; i++) {
        const a = atr[i];
        if (a == null) {
          out.push({});
          continue;
        }
        const hl2 = (dataList[i].high + dataList[i].low) / 2;
        let upper = hl2 + mult * a;
        let lower = hl2 - mult * a;
        if (prevSt != null) {
          if (dir === 1) lower = Math.max(lower, prevSt);
          else upper = Math.min(upper, prevSt);
        }
        const close = dataList[i].close;
        if (prevSt != null) {
          if (dir === 1 && close < prevSt) dir = -1;
          else if (dir === -1 && close > prevSt) dir = 1;
        }
        const st = dir === 1 ? lower : upper;
        prevSt = st;
        out.push({ st });
      }
      return out;
    },
  });

  register({
    name: "MFI",
    shortName: "MFI",
    calcParams: [14],
    figures: [{ key: "mfi", title: "MFI: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 14;
      const tp = dataList.map(typicalPrice);
      const rawFlow = dataList.map((d, i) => {
        const vol = Number(d.volume) || 0;
        return tp[i] * vol;
      });
      return dataList.map((_, i) => {
        if (i < period) return {};
        let pos = 0;
        let neg = 0;
        for (let j = i - period + 1; j <= i; j++) {
          if (tp[j] > tp[j - 1]) pos += rawFlow[j];
          else if (tp[j] < tp[j - 1]) neg += rawFlow[j];
        }
        if (neg === 0) return { mfi: 100 };
        const mr = pos / neg;
        return { mfi: 100 - 100 / (1 + mr) };
      });
    },
  });

  register({
    name: "ADL",
    shortName: "ADL",
    figures: [{ key: "adl", title: "ADL: ", type: "line" }],
    calc: (dataList: KLine[]) => {
      let adl = 0;
      return dataList.map((d) => {
        const range = d.high - d.low;
        const mfm =
          range === 0 ? 0 : (d.close - d.low - (d.high - d.close)) / range;
        adl += mfm * (Number(d.volume) || 0);
        return { adl };
      });
    },
  });

  register({
    name: "CMF",
    shortName: "CMF",
    calcParams: [20],
    figures: [{ key: "cmf", title: "CMF: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const mfv = dataList.map((d) => {
        const range = d.high - d.low;
        const mfm =
          range === 0 ? 0 : (d.close - d.low - (d.high - d.close)) / range;
        return mfm * (Number(d.volume) || 0);
      });
      return dataList.map((_, i) => {
        if (i < period - 1) return {};
        let flow = 0;
        let vol = 0;
        for (let j = i - period + 1; j <= i; j++) {
          flow += mfv[j];
          vol += Number(dataList[j].volume) || 0;
        }
        if (vol === 0) return {};
        return { cmf: flow / vol };
      });
    },
  });

  register({
    name: "AROON",
    shortName: "AROON",
    calcParams: [25],
    figures: [
      { key: "up", title: "UP: ", type: "line" },
      { key: "down", title: "DN: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 25;
      return dataList.map((_, i) => {
        if (i < period) return {};
        const slice = dataList.slice(i - period, i + 1);
        let hi = 0;
        let lo = 0;
        for (let j = 0; j < slice.length; j++) {
          if (slice[j].high >= slice[hi].high) hi = j;
          if (slice[j].low <= slice[lo].low) lo = j;
        }
        return {
          up: ((period - (period - hi)) / period) * 100,
          down: ((period - (period - lo)) / period) * 100,
        };
      });
    },
  });

  register({
    name: "ADX",
    shortName: "ADX",
    calcParams: [14],
    figures: [{ key: "adx", title: "ADX: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 14;
      const tr: number[] = [];
      const plusDM: number[] = [];
      const minusDM: number[] = [];
      for (let i = 0; i < dataList.length; i++) {
        const prev = i > 0 ? dataList[i - 1] : undefined;
        tr.push(trueRange(dataList[i], prev));
        if (!prev) {
          plusDM.push(0);
          minusDM.push(0);
          continue;
        }
        const up = dataList[i].high - prev.high;
        const down = prev.low - dataList[i].low;
        plusDM.push(up > down && up > 0 ? up : 0);
        minusDM.push(down > up && down > 0 ? down : 0);
      }
      const atr = wilderLocal(tr, period);
      const pdm = wilderLocal(plusDM, period);
      const mdm = wilderLocal(minusDM, period);
      const dx: number[] = dataList.map((_, i) => {
        const a = atr[i];
        const p = pdm[i];
        const m = mdm[i];
        if (a == null || a === 0 || p == null || m == null) return NaN;
        const pdi = (p * 100) / a;
        const mdi = (m * 100) / a;
        if (pdi + mdi === 0) return 0;
        return (Math.abs(pdi - mdi) / (pdi + mdi)) * 100;
      });
      const adx = wilderLocal(
        dx.map((v) => (Number.isFinite(v) ? v : 0)),
        period,
      );
      return dataList.map((_, i) =>
        adx[i] == null || !Number.isFinite(dx[i]) ? {} : { adx: adx[i] },
      );
    },
  });

  register({
    name: "WMA",
    shortName: "WMA",
    series: "price",
    calcParams: [20],
    figures: [{ key: "wma", title: "WMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const wma = wmaSeries(
        dataList.map((d) => d.close),
        period,
      );
      return wma.map((v) => (v == null ? {} : { wma: v }));
    },
  });

  register({
    name: "HMA",
    shortName: "HMA",
    series: "price",
    calcParams: [20],
    figures: [{ key: "hma", title: "HMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const hma = hmaFromWma(
        dataList.map((d) => d.close),
        period,
      );
      return hma.map((v) => (v == null ? {} : { hma: v }));
    },
  });
}

function wilderLocal(values: number[], period: number): (number | null)[] {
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
