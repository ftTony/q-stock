/**
 * Other classics: MA Multiple, GMMA, Net Volume, Vol Zero Trend.
 */

import {
  emaSeries,
  smaSeries,
  stdevSeries,
  type Bar,
} from "@/components/charts/indicators/chart-custom-indicator-calcs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

type KLine = Bar & { volume?: number };

const MA_MULTI_PERIODS = [5, 10, 20, 30, 60, 120] as const;
const GMMA_SHORT = [3, 5, 8, 10, 12, 15] as const;
const GMMA_LONG = [30, 35, 40, 45, 50, 60] as const;

export function registerCustomIndicatorsPartF(register: RegisterIndicator) {
  register({
    name: "MAMULTI",
    shortName: "MAx",
    series: "price",
    calcParams: [...MA_MULTI_PERIODS],
    figures: MA_MULTI_PERIODS.map((p) => ({
      key: `ma${p}`,
      title: `MA${p}: `,
      type: "line" as const,
    })),
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      const closes = dataList.map((d) => d.close);
      const periods =
        indicator.calcParams.length >= 6
          ? indicator.calcParams.slice(0, 6).map((n) => Number(n) || 5)
          : [...MA_MULTI_PERIODS];
      const series = periods.map((p) => smaSeries(closes, p));
      return dataList.map((_, i) => {
        const row: Record<string, number> = {};
        periods.forEach((p, idx) => {
          const v = series[idx][i];
          if (v != null) row[`ma${p}`] = v;
        });
        return row;
      });
    },
  });

  register({
    name: "GMMA",
    shortName: "GMMA",
    series: "price",
    calcParams: [],
    figures: [
      ...GMMA_SHORT.map((p) => ({
        key: `s${p}`,
        title: `S${p}: `,
        type: "line" as const,
      })),
      ...GMMA_LONG.map((p) => ({
        key: `l${p}`,
        title: `L${p}: `,
        type: "line" as const,
      })),
    ],
    calc: (dataList: KLine[]) => {
      const closes = dataList.map((d) => d.close);
      const shortS = GMMA_SHORT.map((p) => emaSeries(closes, p));
      const longS = GMMA_LONG.map((p) => emaSeries(closes, p));
      return dataList.map((_, i) => {
        const row: Record<string, number> = {};
        GMMA_SHORT.forEach((p, idx) => {
          const v = shortS[idx][i];
          if (v != null) row[`s${p}`] = v;
        });
        GMMA_LONG.forEach((p, idx) => {
          const v = longS[idx][i];
          if (v != null) row[`l${p}`] = v;
        });
        return row;
      });
    },
  });

  register({
    name: "NETVOL",
    shortName: "NetVol",
    series: "normal",
    calcParams: [1],
    figures: [{ key: "net", title: "NET: ", type: "bar" }],
    calc: (dataList: KLine[]) => {
      let cum = 0;
      return dataList.map((d) => {
        const vol = Number(d.volume) || 0;
        if (d.close > d.open) cum += vol;
        else if (d.close < d.open) cum -= vol;
        return { net: cum };
      });
    },
  });

  register({
    name: "VOLZT",
    shortName: "VZT",
    series: "normal",
    calcParams: [20],
    figures: [{ key: "vzt", title: "VZT: ", type: "line" }],
    calc: (dataList: KLine[], indicator: { calcParams: number[] }) => {
      // Zero-trend close volatility: StdDev of (close − SMA).
      const p = Number(indicator.calcParams[0]) || 20;
      const closes = dataList.map((d) => d.close);
      const ma = smaSeries(closes, p);
      const residual = closes.map((c, i) =>
        ma[i] == null ? 0 : c - ma[i]!,
      );
      const sd = stdevSeries(residual, p);
      return dataList.map((_, i) => {
        if (ma[i] == null || sd[i] == null) return {};
        return { vzt: sd[i]! };
      });
    },
  });
}
