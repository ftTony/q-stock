/**
 * Custom klinecharts templates — DEMA through Ichimoku (part B).
 */

import {
  emaSeries,
  rsiSeries,
  smaSeries,
  stdevSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

export function registerCustomIndicatorsPartB(register: RegisterIndicator) {
  register({
    name: "DEMA",
    shortName: "DEMA",
    series: "price",
    calcParams: [20],
    figures: [{ key: "dema", title: "DEMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const closes = dataList.map((d) => d.close);
      const e1 = emaSeries(closes, period);
      const e1Filled = e1.map((v, i) => (v == null ? closes[i] : v));
      const e2 = emaSeries(e1Filled, period);
      return dataList.map((_, i) => {
        if (e1[i] == null || e2[i] == null) return {};
        return { dema: 2 * e1[i]! - e2[i]! };
      });
    },
  });

  register({
    name: "TEMA",
    shortName: "TEMA",
    series: "price",
    calcParams: [20],
    figures: [{ key: "tema", title: "TEMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const closes = dataList.map((d) => d.close);
      const e1 = emaSeries(closes, period);
      const f1 = e1.map((v, i) => (v == null ? closes[i] : v));
      const e2 = emaSeries(f1, period);
      const f2 = e2.map((v, i) => (v == null ? f1[i] : v));
      const e3 = emaSeries(f2, period);
      return dataList.map((_, i) => {
        if (e1[i] == null || e2[i] == null || e3[i] == null) return {};
        return { tema: 3 * e1[i]! - 3 * e2[i]! + e3[i]! };
      });
    },
  });

  register({
    name: "ENVELOPE",
    shortName: "ENV",
    series: "price",
    calcParams: [20, 2.5],
    figures: [
      { key: "mid", title: "MID: ", type: "line" },
      { key: "upper", title: "UP: ", type: "line" },
      { key: "lower", title: "DN: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const pct = (Number(indicator.calcParams[1]) || 2.5) / 100;
      const mid = smaSeries(
        dataList.map((d) => d.close),
        period,
      );
      return dataList.map((_, i) => {
        if (mid[i] == null) return {};
        return {
          mid: mid[i],
          upper: mid[i]! * (1 + pct),
          lower: mid[i]! * (1 - pct),
        };
      });
    },
  });

  register({
    name: "STOCHRSI",
    shortName: "StochRSI",
    calcParams: [14, 14, 3],
    figures: [
      { key: "k", title: "K: ", type: "line" },
      { key: "d", title: "D: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const rsiP = Number(indicator.calcParams[0]) || 14;
      const stochP = Number(indicator.calcParams[1]) || 14;
      const smooth = Number(indicator.calcParams[2]) || 3;
      const rsi = rsiSeries(
        dataList.map((d) => d.close),
        rsiP,
      );
      const stoch: (number | null)[] = rsi.map((v, i) => {
        if (v == null || i < stochP - 1) return null;
        const window = rsi
          .slice(i - stochP + 1, i + 1)
          .filter((x): x is number => x != null);
        if (window.length < stochP) return null;
        const lo = Math.min(...window);
        const hi = Math.max(...window);
        if (hi === lo) return 50;
        return ((v - lo) / (hi - lo)) * 100;
      });
      const k = smaSeries(
        stoch.map((v) => v ?? 0),
        smooth,
      ).map((v, i) => (stoch[i] == null ? null : v));
      const d = smaSeries(
        k.map((v) => v ?? 0),
        smooth,
      ).map((v, i) => (k[i] == null ? null : v));
      return dataList.map((_, i) => {
        if (k[i] == null) return {};
        return { k: k[i], d: d[i] ?? undefined };
      });
    },
  });

  register({
    name: "UO",
    shortName: "UO",
    calcParams: [7, 14, 28],
    figures: [{ key: "uo", title: "UO: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const p1 = Number(indicator.calcParams[0]) || 7;
      const p2 = Number(indicator.calcParams[1]) || 14;
      const p3 = Number(indicator.calcParams[2]) || 28;
      const bp: number[] = [];
      const tr: number[] = [];
      for (let i = 0; i < dataList.length; i++) {
        const prevClose = i > 0 ? dataList[i - 1].close : dataList[i].open;
        const low = Math.min(dataList[i].low, prevClose);
        const high = Math.max(dataList[i].high, prevClose);
        bp.push(dataList[i].close - low);
        tr.push(high - low);
      }
      const avg = (arr: number[], end: number, period: number) => {
        let s = 0;
        for (let i = end - period + 1; i <= end; i++) s += arr[i];
        return s;
      };
      return dataList.map((_, i) => {
        if (i < p3 - 1) return {};
        const a1 = avg(bp, i, p1) / avg(tr, i, p1);
        const a2 = avg(bp, i, p2) / avg(tr, i, p2);
        const a3 = avg(bp, i, p3) / avg(tr, i, p3);
        return { uo: 100 * ((4 * a1 + 2 * a2 + a3) / 7) };
      });
    },
  });

  register({
    name: "PPO",
    shortName: "PPO",
    calcParams: [12, 26, 9],
    figures: [
      { key: "ppo", title: "PPO: ", type: "line" },
      { key: "signal", title: "SIG: ", type: "line" },
      {
        key: "hist",
        title: "HIST: ",
        type: "bar",
        baseValue: 0,
      },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fast = Number(indicator.calcParams[0]) || 12;
      const slow = Number(indicator.calcParams[1]) || 26;
      const sig = Number(indicator.calcParams[2]) || 9;
      const closes = dataList.map((d) => d.close);
      const ef = emaSeries(closes, fast);
      const es = emaSeries(closes, slow);
      const ppo = closes.map((_, i) => {
        if (ef[i] == null || es[i] == null || es[i] === 0) return null;
        return ((ef[i]! - es[i]!) / es[i]!) * 100;
      });
      const signal = emaSeries(
        ppo.map((v) => v ?? 0),
        sig,
      ).map((v, i) => (ppo[i] == null ? null : v));
      return dataList.map((_, i) => {
        if (ppo[i] == null) return {};
        const s = signal[i];
        return {
          ppo: ppo[i],
          signal: s ?? undefined,
          hist: s == null ? undefined : ppo[i]! - s,
        };
      });
    },
  });

  register({
    name: "FORCE",
    shortName: "FI",
    calcParams: [13],
    figures: [{ key: "fi", title: "FI: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 13;
      const raw = dataList.map((d, i) => {
        if (i === 0) return 0;
        return (d.close - dataList[i - 1].close) * (Number(d.volume) || 0);
      });
      const fi = emaSeries(raw, period);
      return fi.map((v) => (v == null ? {} : { fi: v }));
    },
  });

  register({
    name: "CHAIKIN",
    shortName: "CHO",
    calcParams: [3, 10],
    figures: [{ key: "cho", title: "CHO: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fast = Number(indicator.calcParams[0]) || 3;
      const slow = Number(indicator.calcParams[1]) || 10;
      let adl = 0;
      const adlSeries = dataList.map((d) => {
        const range = d.high - d.low;
        const mfm =
          range === 0 ? 0 : (d.close - d.low - (d.high - d.close)) / range;
        adl += mfm * (Number(d.volume) || 0);
        return adl;
      });
      const ef = emaSeries(adlSeries, fast);
      const es = emaSeries(adlSeries, slow);
      return dataList.map((_, i) => {
        if (ef[i] == null || es[i] == null) return {};
        return { cho: ef[i]! - es[i]! };
      });
    },
  });

  register({
    name: "BOLLPCTB",
    shortName: "%B",
    calcParams: [20, 2],
    figures: [{ key: "pctb", title: "%B: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const mult = Number(indicator.calcParams[1]) || 2;
      const closes = dataList.map((d) => d.close);
      const mid = smaSeries(closes, period);
      const sd = stdevSeries(closes, period);
      return dataList.map((_, i) => {
        if (mid[i] == null || sd[i] == null || sd[i] === 0) return {};
        const upper = mid[i]! + mult * sd[i]!;
        const lower = mid[i]! - mult * sd[i]!;
        return { pctb: (closes[i] - lower) / (upper - lower) };
      });
    },
  });

  register({
    name: "BOLLWIDTH",
    shortName: "BBW",
    calcParams: [20, 2],
    figures: [{ key: "bbw", title: "BBW: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const mult = Number(indicator.calcParams[1]) || 2;
      const closes = dataList.map((d) => d.close);
      const mid = smaSeries(closes, period);
      const sd = stdevSeries(closes, period);
      return dataList.map((_, i) => {
        if (mid[i] == null || sd[i] == null || mid[i] === 0) return {};
        return { bbw: (2 * mult * sd[i]!) / mid[i]! };
      });
    },
  });

  register({
    name: "ICHIMOKU",
    shortName: "ICH",
    series: "price",
    calcParams: [9, 26, 52],
    figures: [
      { key: "tenkan", title: "TEN: ", type: "line" },
      { key: "kijun", title: "KIJ: ", type: "line" },
      { key: "spanA", title: "SA: ", type: "line" },
      { key: "spanB", title: "SB: ", type: "line" },
      { key: "chikou", title: "CHI: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const tenkanP = Number(indicator.calcParams[0]) || 9;
      const kijunP = Number(indicator.calcParams[1]) || 26;
      const spanBP = Number(indicator.calcParams[2]) || 52;
      const midHL = (end: number, period: number) => {
        if (end < period - 1) return null;
        const slice = dataList.slice(end - period + 1, end + 1);
        return (
          (Math.max(...slice.map((d) => d.high)) +
            Math.min(...slice.map((d) => d.low))) /
          2
        );
      };
      const tenkan = dataList.map((_, i) => midHL(i, tenkanP));
      const kijun = dataList.map((_, i) => midHL(i, kijunP));
      const spanA = dataList.map((_, i) => {
        if (tenkan[i] == null || kijun[i] == null) return null;
        return (tenkan[i]! + kijun[i]!) / 2;
      });
      const spanB = dataList.map((_, i) => midHL(i, spanBP));
      return dataList.map((d, i) => {
        const row: Record<string, number> = {};
        if (tenkan[i] != null) row.tenkan = tenkan[i]!;
        if (kijun[i] != null) row.kijun = kijun[i]!;
        // Cloud shifted forward visually is advanced; we plot unshifted spans.
        if (spanA[i] != null) row.spanA = spanA[i]!;
        if (spanB[i] != null) row.spanB = spanB[i]!;
        const chiIdx = i + kijunP;
        if (chiIdx < dataList.length) {
          // chikou plotted at current as close displaced later is hard without
          // shift API; store close as chikou for tooltip reference.
          row.chikou = d.close;
        }
        return row;
      });
    },
  });
}
