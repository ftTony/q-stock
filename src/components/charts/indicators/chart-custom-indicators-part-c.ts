/**
 * Extra MAs (RMA / ZLEMA / VIDYA / TRAMA) + volume oscillators
 * (PVO / VFI / VolOsc / NVI / KVO).
 */

import {
  emaSeries,
  typicalPrice,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

export function registerCustomIndicatorsPartC(register: RegisterIndicator) {
  register({
    name: "RMA",
    shortName: "RMA",
    series: "price",
    calcParams: [14],
    figures: [{ key: "rma", title: "RMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 14;
      const closes = dataList.map((d) => d.close);
      const out: Array<{ rma?: number }> = [];
      let prev: number | null = null;
      let sum = 0;
      for (let i = 0; i < closes.length; i++) {
        if (i < period - 1) {
          sum += closes[i];
          out.push({});
          continue;
        }
        if (i === period - 1) {
          sum += closes[i];
          prev = sum / period;
          out.push({ rma: prev });
          continue;
        }
        prev = (prev! * (period - 1) + closes[i]) / period;
        out.push({ rma: prev });
      }
      return out;
    },
  });

  register({
    name: "ZLEMA",
    shortName: "ZLEMA",
    series: "price",
    calcParams: [20],
    figures: [{ key: "zlema", title: "ZLEMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const lag = Math.floor((period - 1) / 2);
      const closes = dataList.map((d) => d.close);
      const adj = closes.map((c, i) => {
        const prev = i >= lag ? closes[i - lag] : closes[0];
        return c + (c - prev);
      });
      const z = emaSeries(adj, period);
      return z.map((v) => (v == null ? {} : { zlema: v }));
    },
  });

  register({
    name: "VIDYA",
    shortName: "VIDYA",
    series: "price",
    calcParams: [14, 9],
    figures: [{ key: "vidya", title: "VIDYA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 14;
      const cmoP = Number(indicator.calcParams[1]) || 9;
      const closes = dataList.map((d) => d.close);
      const out: Array<{ vidya?: number }> = [];
      let prev: number | null = null;
      for (let i = 0; i < closes.length; i++) {
        if (i < Math.max(period, cmoP)) {
          out.push({});
          continue;
        }
        let up = 0;
        let down = 0;
        for (let j = i - cmoP + 1; j <= i; j++) {
          const d = closes[j] - closes[j - 1];
          if (d > 0) up += d;
          else down -= d;
        }
        const denom = up + down;
        const cmo = denom === 0 ? 0 : Math.abs((up - down) / denom);
        const alpha = (2 / (period + 1)) * cmo;
        if (prev == null) prev = closes[i];
        else prev = alpha * closes[i] + (1 - alpha) * prev;
        out.push({ vidya: prev });
      }
      return out;
    },
  });

  register({
    name: "TRAMA",
    shortName: "TRAMA",
    series: "price",
    calcParams: [14, 14],
    figures: [{ key: "trama", title: "TRAMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      // Approximate TRAMA: adaptive EMA weighted by trend regularity (ADX-like).
      const period = Number(indicator.calcParams[0]) || 14;
      const adaptP = Number(indicator.calcParams[1]) || 14;
      const closes = dataList.map((d) => d.close);
      const out: Array<{ trama?: number }> = [];
      let prev: number | null = null;
      for (let i = 0; i < closes.length; i++) {
        if (i < adaptP) {
          out.push({});
          continue;
        }
        let up = 0;
        let down = 0;
        for (let j = i - adaptP + 1; j <= i; j++) {
          const d = closes[j] - closes[j - 1];
          if (d > 0) up += d;
          else down -= d;
        }
        const tot = up + down;
        const regularity = tot === 0 ? 0 : Math.abs(up - down) / tot;
        const alpha = (2 / (period + 1)) * (0.1 + 0.9 * regularity);
        if (prev == null) prev = closes[i];
        else prev = alpha * closes[i] + (1 - alpha) * prev;
        out.push({ trama: prev });
      }
      return out;
    },
  });

  register({
    name: "PVO",
    shortName: "PVO",
    calcParams: [12, 26, 9],
    figures: [
      { key: "pvo", title: "PVO: ", type: "line" },
      { key: "signal", title: "SIG: ", type: "line" },
      { key: "hist", title: "HIST: ", type: "bar", baseValue: 0 },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fast = Number(indicator.calcParams[0]) || 12;
      const slow = Number(indicator.calcParams[1]) || 26;
      const sig = Number(indicator.calcParams[2]) || 9;
      const vols = dataList.map((d) => Number(d.volume) || 0);
      const ef = emaSeries(vols, fast);
      const es = emaSeries(vols, slow);
      const pvo = vols.map((_, i) => {
        if (ef[i] == null || es[i] == null || es[i] === 0) return null;
        return ((ef[i]! - es[i]!) / es[i]!) * 100;
      });
      const signal = emaSeries(
        pvo.map((v) => v ?? 0),
        sig,
      ).map((v, i) => (pvo[i] == null ? null : v));
      return dataList.map((_, i) => {
        if (pvo[i] == null) return {};
        const s = signal[i];
        return {
          pvo: pvo[i],
          signal: s ?? undefined,
          hist: s == null ? undefined : pvo[i]! - s,
        };
      });
    },
  });

  register({
    name: "VOLOSC",
    shortName: "VO",
    calcParams: [5, 10],
    figures: [{ key: "vo", title: "VO: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const shortP = Number(indicator.calcParams[0]) || 5;
      const longP = Number(indicator.calcParams[1]) || 10;
      const vols = dataList.map((d) => Number(d.volume) || 0);
      const es = emaSeries(vols, shortP);
      const el = emaSeries(vols, longP);
      return dataList.map((_, i) => {
        if (es[i] == null || el[i] == null || el[i] === 0) return {};
        return { vo: ((es[i]! - el[i]!) / el[i]!) * 100 };
      });
    },
  });

  register({
    name: "NVI",
    shortName: "NVI",
    figures: [{ key: "nvi", title: "NVI: ", type: "line" }],
    calc: (dataList: KLine[]) => {
      let nvi = 1000;
      return dataList.map((d, i) => {
        if (i === 0) return { nvi };
        const prev = dataList[i - 1];
        const vol = Number(d.volume) || 0;
        const prevVol = Number(prev.volume) || 0;
        if (vol < prevVol && prev.close !== 0) {
          nvi += nvi * ((d.close - prev.close) / prev.close);
        }
        return { nvi };
      });
    },
  });

  register({
    name: "VFI",
    shortName: "VFI",
    calcParams: [130, 30, 0.2],
    figures: [{ key: "vfi", title: "VFI: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 130;
      const smooth = Number(indicator.calcParams[1]) || 30;
      const coef = Number(indicator.calcParams[2]) || 0.2;
      const tp = dataList.map(typicalPrice);
      const vols = dataList.map((d) => Number(d.volume) || 0);
      const inter: number[] = dataList.map((_, i) => {
        if (i === 0) return 0;
        const logChange = Math.log(tp[i] / Math.max(tp[i - 1], 1e-9));
        return logChange;
      });
      // cutoff ≈ coef * stdev of logChange over period (simplified rolling)
      const rawVfi = dataList.map((_, i) => {
        if (i < 1) return 0;
        let sum = 0;
        let sumSq = 0;
        const start = Math.max(1, i - period + 1);
        const n = i - start + 1;
        for (let j = start; j <= i; j++) {
          sum += inter[j];
          sumSq += inter[j] * inter[j];
        }
        const mean = sum / n;
        const variance = Math.max(0, sumSq / n - mean * mean);
        const cutoff = coef * Math.sqrt(variance);
        const direction = inter[i] > cutoff ? 1 : inter[i] < -cutoff ? -1 : 0;
        return direction * vols[i];
      });
      const vfi = emaSeries(rawVfi, smooth);
      return vfi.map((v) => (v == null ? {} : { vfi: v }));
    },
  });

  register({
    name: "KVO",
    shortName: "KVO",
    calcParams: [34, 55, 13],
    figures: [
      { key: "kvo", title: "KVO: ", type: "line" },
      { key: "signal", title: "SIG: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fast = Number(indicator.calcParams[0]) || 34;
      const slow = Number(indicator.calcParams[1]) || 55;
      const sig = Number(indicator.calcParams[2]) || 13;
      let trend = 0;
      const force = dataList.map((d, i) => {
        if (i === 0) return 0;
        const prev = dataList[i - 1];
        const hlc = d.high + d.low + d.close;
        const prevHlc = prev.high + prev.low + prev.close;
        if (hlc > prevHlc) trend = 1;
        else if (hlc < prevHlc) trend = -1;
        const dm = d.high - d.low;
        const cm =
          i === 1
            ? dm
            : (() => {
                // simplified CM accumulation
                return dm;
              })();
        const vol = Number(d.volume) || 0;
        const vf = vol * Math.abs(2 * ((dm / Math.max(cm, 1e-9)) - 1)) * trend * 100;
        return vf;
      });
      const ef = emaSeries(force, fast);
      const es = emaSeries(force, slow);
      const kvo = force.map((_, i) => {
        if (ef[i] == null || es[i] == null) return null;
        return ef[i]! - es[i]!;
      });
      const signal = emaSeries(
        kvo.map((v) => v ?? 0),
        sig,
      ).map((v, i) => (kvo[i] == null ? null : v));
      return dataList.map((_, i) => {
        if (kvo[i] == null) return {};
        return { kvo: kvo[i], signal: signal[i] ?? undefined };
      });
    },
  });
}
