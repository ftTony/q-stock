/**
 * In-list subgroups for the indicator library (left-nav families stay 4).
 */

import type {
  IndicatorCatalogEntry,
  IndicatorFamily,
} from "@/components/charts/indicators/chart-indicator-catalog-types";

export const INDICATOR_SUBGROUPS = [
  "averages",
  "channelsTrails",
  "trendOther",
  "oscillators",
  "momentumDiff",
  "trendStrength",
  "bands",
  "volMeasures",
  "volSentiment",
  "volumeBars",
  "moneyFlow",
] as const;

export type IndicatorSubgroup = (typeof INDICATOR_SUBGROUPS)[number];

export const SUBGROUP_LABEL_KEY: Record<IndicatorSubgroup, string> = {
  averages: "indicatorSubgroupAverages",
  channelsTrails: "indicatorSubgroupChannelsTrails",
  trendOther: "indicatorSubgroupTrendOther",
  oscillators: "indicatorSubgroupOscillators",
  momentumDiff: "indicatorSubgroupMomentumDiff",
  trendStrength: "indicatorSubgroupTrendStrength",
  bands: "indicatorSubgroupBands",
  volMeasures: "indicatorSubgroupVolMeasures",
  volSentiment: "indicatorSubgroupVolSentiment",
  volumeBars: "indicatorSubgroupVolumeBars",
  moneyFlow: "indicatorSubgroupMoneyFlow",
};

/** Family → subgroup display order. */
export const FAMILY_SUBGROUP_ORDER: Record<
  IndicatorFamily,
  readonly IndicatorSubgroup[]
> = {
  trend: ["averages", "channelsTrails", "trendOther"],
  momentum: ["oscillators", "momentumDiff", "trendStrength"],
  volatility: ["bands", "volMeasures", "volSentiment"],
  volume: ["volumeBars", "moneyFlow"],
};

const ID_TO_SUBGROUP: Record<string, IndicatorSubgroup> = {
  // trend — averages
  ma: "averages",
  ema: "averages",
  sma: "averages",
  wma: "averages",
  hma: "averages",
  dema: "averages",
  tema: "averages",
  rma: "averages",
  zlema: "averages",
  vidya: "averages",
  trama: "averages",
  bbi: "averages",
  avp: "averages",
  maMulti: "averages",
  gmma: "averages",
  typPrice: "averages",
  lsma: "averages",
  // trend — channels / trails
  sar: "channelsTrails",
  supertrend: "channelsTrails",
  ichimoku: "channelsTrails",
  envelope: "channelsTrails",
  chandelier: "channelsTrails",
  ckStop: "channelsTrails",
  alligator: "channelsTrails",
  // trend — other
  dma: "trendOther",
  trix: "trendOther",
  dmi: "trendOther",
  maCross: "trendOther",
  emaCross: "trendOther",
  maEmaCross: "trendOther",

  // momentum — oscillators
  rsi: "oscillators",
  kdj: "oscillators",
  cci: "oscillators",
  wr: "oscillators",
  stochRsi: "oscillators",
  uo: "oscillators",
  bias: "oscillators",
  psy: "oscillators",
  rci: "oscillators",
  // momentum — diff / rate
  macd: "momentumDiff",
  ppo: "momentumDiff",
  roc: "momentumDiff",
  mtm: "momentumDiff",
  ao: "momentumDiff",
  ac: "momentumDiff",
  tii: "momentumDiff",
  asi: "momentumDiff",
  // momentum — strength
  adx: "trendStrength",
  aroon: "trendStrength",
  majority: "trendStrength",

  // volatility — bands
  boll: "bands",
  keltner: "bands",
  donchian: "bands",
  predRange: "bands",
  seb: "bands",
  // volatility — measures
  atr: "volMeasures",
  bollPctB: "volMeasures",
  bollWidth: "volMeasures",
  stdErr: "volMeasures",
  volIndex: "volMeasures",
  volZt: "volMeasures",
  hvC2c: "volMeasures",
  hvOhlc: "volMeasures",
  chopZone: "volMeasures",
  // volatility — sentiment-style
  brar: "volSentiment",
  cr: "volSentiment",

  // volume — bars / tempo
  vol: "volumeBars",
  volOsc: "volumeBars",
  pvo: "volumeBars",
  nvi: "volumeBars",
  volDelta: "volumeBars",
  cvd: "volumeBars",
  // volume — money flow
  obv: "moneyFlow",
  vr: "moneyFlow",
  emv: "moneyFlow",
  vwap: "moneyFlow",
  mfi: "moneyFlow",
  adl: "moneyFlow",
  cmf: "moneyFlow",
  forceIndex: "moneyFlow",
  chaikinOsc: "moneyFlow",
  pvt: "moneyFlow",
  vfi: "moneyFlow",
  kvo: "moneyFlow",
  netVol: "moneyFlow",
};

export function subgroupForIndicator(
  id: string,
): IndicatorSubgroup | null {
  return ID_TO_SUBGROUP[id] ?? null;
}

export type IndicatorListSection = {
  subgroup: IndicatorSubgroup | null;
  rows: IndicatorCatalogEntry[];
};

/**
 * Split a flat catalog slice into labeled sections.
 * `family` set → ordered subgroups for that family; omit → single flat section
 * (search / favorites). Unknown ids fall into a trailing unlabeled bucket.
 */
export function groupIndicatorList(
  list: readonly IndicatorCatalogEntry[],
  family: IndicatorFamily | null,
): IndicatorListSection[] {
  if (!list.length) return [];
  if (!family) {
    return [{ subgroup: null, rows: [...list] }];
  }

  const order = FAMILY_SUBGROUP_ORDER[family];
  const buckets = new Map<IndicatorSubgroup | "other", IndicatorCatalogEntry[]>();
  for (const key of order) buckets.set(key, []);
  buckets.set("other", []);

  for (const row of list) {
    const g = subgroupForIndicator(row.id);
    if (g && buckets.has(g)) buckets.get(g)!.push(row);
    else buckets.get("other")!.push(row);
  }

  const sections: IndicatorListSection[] = [];
  for (const key of order) {
    const rows = buckets.get(key)!;
    if (rows.length) sections.push({ subgroup: key, rows });
  }
  const orphan = buckets.get("other")!;
  if (orphan.length) sections.push({ subgroup: null, rows: orphan });
  return sections;
}
