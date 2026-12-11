/**
 * TV Other gaps: ASI, Chop Zone, LSMA, MA/EMA crosses, HV C2C / OHLC.
 */

import {
  asiSeries,
  chopZoneSeries,
  cvdSeries,
  emaSeries,
  hvCloseToCloseSeries,
  hvOhlcSeries,
  lsmaSeries,
  smaSeries,
  volumeDeltaSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

export function registerCustomIndicatorsPartG(register: RegisterIndicator) {
  register({
    name: "ASI",
    shortName: "ASI",
    calcParams: [3],
    figures: [{ key: "asi", title: "ASI: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const limit = Number(indicator.calcParams[0]) || 3;
      const series = asiSeries(dataList, limit);
      return series.map((v) => (v == null ? {} : { asi: v }));
    },
  });

  register({
    name: "CHOPZONE",
    shortName: "CZ",
    calcParams: [34, 14],
    figures: [{ key: "cz", title: "CZ: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const emaP = Number(indicator.calcParams[0]) || 34;
      const atrP = Number(indicator.calcParams[1]) || 14;
      const series = chopZoneSeries(dataList, emaP, atrP);
      return series.map((v) => (v == null ? {} : { cz: v }));
    },
  });

  register({
    name: "LSMA",
    shortName: "LSMA",
    series: "price",
    calcParams: [25],
    figures: [{ key: "lsma", title: "LSMA: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 25;
      const closes = dataList.map((d) => d.close);
      const series = lsmaSeries(closes, period);
      return series.map((v) => (v == null ? {} : { lsma: v }));
    },
  });

  register({
    name: "MACROSS",
    shortName: "MAx",
    series: "price",
    calcParams: [10, 20],
    figures: [
      { key: "fast", title: "MA1: ", type: "line" },
      { key: "slow", title: "MA2: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fastP = Number(indicator.calcParams[0]) || 10;
      const slowP = Number(indicator.calcParams[1]) || 20;
      const closes = dataList.map((d) => d.close);
      const fast = smaSeries(closes, fastP);
      const slow = smaSeries(closes, slowP);
      return dataList.map((_, i) => {
        const row: Record<string, number> = {};
        if (fast[i] != null) row.fast = fast[i]!;
        if (slow[i] != null) row.slow = slow[i]!;
        return row;
      });
    },
  });

  register({
    name: "EMACROSS",
    shortName: "EMAx",
    series: "price",
    calcParams: [12, 26],
    figures: [
      { key: "fast", title: "EMA1: ", type: "line" },
      { key: "slow", title: "EMA2: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const fastP = Number(indicator.calcParams[0]) || 12;
      const slowP = Number(indicator.calcParams[1]) || 26;
      const closes = dataList.map((d) => d.close);
      const fast = emaSeries(closes, fastP);
      const slow = emaSeries(closes, slowP);
      return dataList.map((_, i) => {
        const row: Record<string, number> = {};
        if (fast[i] != null) row.fast = fast[i]!;
        if (slow[i] != null) row.slow = slow[i]!;
        return row;
      });
    },
  });

  register({
    name: "MAEMACROSS",
    shortName: "MAxE",
    series: "price",
    calcParams: [10, 20],
    figures: [
      { key: "ma", title: "MA: ", type: "line" },
      { key: "ema", title: "EMA: ", type: "line" },
    ],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const maP = Number(indicator.calcParams[0]) || 10;
      const emaP = Number(indicator.calcParams[1]) || 20;
      const closes = dataList.map((d) => d.close);
      const ma = smaSeries(closes, maP);
      const ema = emaSeries(closes, emaP);
      return dataList.map((_, i) => {
        const row: Record<string, number> = {};
        if (ma[i] != null) row.ma = ma[i]!;
        if (ema[i] != null) row.ema = ema[i]!;
        return row;
      });
    },
  });

  register({
    name: "HVC2C",
    shortName: "HVc",
    calcParams: [20],
    figures: [{ key: "hv", title: "HV%: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const closes = dataList.map((d) => d.close);
      const series = hvCloseToCloseSeries(closes, period);
      return series.map((v) => (v == null ? {} : { hv: v }));
    },
  });

  register({
    name: "HVOHLC",
    shortName: "HVo",
    calcParams: [20],
    figures: [{ key: "hv", title: "HV%: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const period = Number(indicator.calcParams[0]) || 20;
      const series = hvOhlcSeries(dataList, period);
      return series.map((v) => (v == null ? {} : { hv: v }));
    },
  });

  register({
    name: "VOLDELTA",
    shortName: "VD",
    calcParams: [],
    figures: [{ key: "vd", title: "VD: ", type: "bar", baseValue: 0 }],
    calc: (dataList: KLine[]) => {
      const series = volumeDeltaSeries(dataList);
      return series.map((v) => (v == null ? {} : { vd: v }));
    },
  });

  register({
    name: "CVD",
    shortName: "CVD",
    calcParams: [],
    figures: [{ key: "cvd", title: "CVD: ", type: "line" }],
    calc: (dataList: KLine[]) => {
      const series = cvdSeries(dataList);
      return series.map((v) => (v == null ? {} : { cvd: v }));
    },
  });
}
