/**
 * Curated indicator catalog for the library browse shell.
 * `id` keys align with chart UI settings flags when live; `comingSoon` rows are browse-only.
 */

export const INDICATOR_FAMILIES = [
  "trend",
  "momentum",
  "volatility",
  "volume",
  "structure",
] as const;

export type IndicatorFamily = (typeof INDICATOR_FAMILIES)[number];

export type IndicatorCatalogEntry = {
  id: string;
  family: IndicatorFamily;
  engineName: string;
  /** Short chip label on toolbar / list. */
  shortLabel: string;
  descriptionKey: string;
  nameKey: string;
  /** Main pane overlay vs sub-pane. */
  pane: "candle" | "separate";
  calcParams?: number[];
  /** Always present on chart (e.g. VOL); not toggled by user bound. */
  alwaysOn?: boolean;
  /** Listed in library only; not wired to chart sync yet. */
  comingSoon?: boolean;
};

/** Soft cap on concurrently enabled user-toggled indicators (excludes alwaysOn). */
export const MAX_USER_INDICATORS = 8;

function live(
  partial: Omit<IndicatorCatalogEntry, "comingSoon">,
): IndicatorCatalogEntry {
  return partial;
}

function soon(
  partial: Omit<IndicatorCatalogEntry, "comingSoon" | "alwaysOn">,
): IndicatorCatalogEntry {
  return { ...partial, comingSoon: true };
}

export const INDICATOR_CATALOG: readonly IndicatorCatalogEntry[] = [
  // —— Trend (live) ——
  live({
    id: "ma",
    family: "trend",
    engineName: "MA",
    shortLabel: "MA",
    nameKey: "indicatorNameMa",
    descriptionKey: "indicatorDescMa",
    pane: "candle",
    calcParams: [7, 25, 99],
  }),
  live({
    id: "ema",
    family: "trend",
    engineName: "EMA",
    shortLabel: "EMA",
    nameKey: "indicatorNameEma",
    descriptionKey: "indicatorDescEma",
    pane: "candle",
    calcParams: [12, 26],
  }),
  live({
    id: "sar",
    family: "trend",
    engineName: "SAR",
    shortLabel: "SAR",
    nameKey: "indicatorNameSar",
    descriptionKey: "indicatorDescSar",
    pane: "candle",
  }),
  soon({
    id: "sma",
    family: "trend",
    engineName: "SMA",
    shortLabel: "SMA",
    nameKey: "indicatorNameSma",
    descriptionKey: "indicatorDescSma",
    pane: "candle",
  }),
  soon({
    id: "dma",
    family: "trend",
    engineName: "DMA",
    shortLabel: "DMA",
    nameKey: "indicatorNameDma",
    descriptionKey: "indicatorDescDma",
    pane: "separate",
  }),
  soon({
    id: "trix",
    family: "trend",
    engineName: "TRIX",
    shortLabel: "TRIX",
    nameKey: "indicatorNameTrix",
    descriptionKey: "indicatorDescTrix",
    pane: "separate",
  }),
  soon({
    id: "dmi",
    family: "trend",
    engineName: "DMI",
    shortLabel: "DMI",
    nameKey: "indicatorNameDmi",
    descriptionKey: "indicatorDescDmi",
    pane: "separate",
  }),

  // —— Momentum ——
  live({
    id: "rsi",
    family: "momentum",
    engineName: "RSI",
    shortLabel: "RSI",
    nameKey: "indicatorNameRsi",
    descriptionKey: "indicatorDescRsi",
    pane: "separate",
  }),
  live({
    id: "macd",
    family: "momentum",
    engineName: "MACD",
    shortLabel: "MACD",
    nameKey: "indicatorNameMacd",
    descriptionKey: "indicatorDescMacd",
    pane: "separate",
  }),
  live({
    id: "kdj",
    family: "momentum",
    engineName: "KDJ",
    shortLabel: "KDJ",
    nameKey: "indicatorNameKdj",
    descriptionKey: "indicatorDescKdj",
    pane: "separate",
  }),
  soon({
    id: "cci",
    family: "momentum",
    engineName: "CCI",
    shortLabel: "CCI",
    nameKey: "indicatorNameCci",
    descriptionKey: "indicatorDescCci",
    pane: "separate",
  }),
  soon({
    id: "wr",
    family: "momentum",
    engineName: "WR",
    shortLabel: "WR",
    nameKey: "indicatorNameWr",
    descriptionKey: "indicatorDescWr",
    pane: "separate",
  }),
  soon({
    id: "roc",
    family: "momentum",
    engineName: "ROC",
    shortLabel: "ROC",
    nameKey: "indicatorNameRoc",
    descriptionKey: "indicatorDescRoc",
    pane: "separate",
  }),
  soon({
    id: "mtm",
    family: "momentum",
    engineName: "MTM",
    shortLabel: "MTM",
    nameKey: "indicatorNameMtm",
    descriptionKey: "indicatorDescMtm",
    pane: "separate",
  }),
  soon({
    id: "bias",
    family: "momentum",
    engineName: "BIAS",
    shortLabel: "BIAS",
    nameKey: "indicatorNameBias",
    descriptionKey: "indicatorDescBias",
    pane: "separate",
  }),
  soon({
    id: "psy",
    family: "momentum",
    engineName: "PSY",
    shortLabel: "PSY",
    nameKey: "indicatorNamePsy",
    descriptionKey: "indicatorDescPsy",
    pane: "separate",
  }),
  soon({
    id: "ao",
    family: "momentum",
    engineName: "AO",
    shortLabel: "AO",
    nameKey: "indicatorNameAo",
    descriptionKey: "indicatorDescAo",
    pane: "separate",
  }),

  // —— Volatility ——
  live({
    id: "boll",
    family: "volatility",
    engineName: "BOLL",
    shortLabel: "BOLL",
    nameKey: "indicatorNameBoll",
    descriptionKey: "indicatorDescBoll",
    pane: "candle",
  }),
  soon({
    id: "atr",
    family: "volatility",
    engineName: "ATR",
    shortLabel: "ATR",
    nameKey: "indicatorNameAtr",
    descriptionKey: "indicatorDescAtr",
    pane: "separate",
  }),
  soon({
    id: "brar",
    family: "volatility",
    engineName: "BRAR",
    shortLabel: "BRAR",
    nameKey: "indicatorNameBrar",
    descriptionKey: "indicatorDescBrar",
    pane: "separate",
  }),
  soon({
    id: "keltner",
    family: "volatility",
    engineName: "KELTNER",
    shortLabel: "KC",
    nameKey: "indicatorNameKeltner",
    descriptionKey: "indicatorDescKeltner",
    pane: "candle",
  }),

  // —— Volume ——
  live({
    id: "vol",
    family: "volume",
    engineName: "VOL",
    shortLabel: "VOL",
    nameKey: "indicatorNameVol",
    descriptionKey: "indicatorDescVol",
    pane: "separate",
    alwaysOn: true,
  }),
  soon({
    id: "obv",
    family: "volume",
    engineName: "OBV",
    shortLabel: "OBV",
    nameKey: "indicatorNameObv",
    descriptionKey: "indicatorDescObv",
    pane: "separate",
  }),
  soon({
    id: "vr",
    family: "volume",
    engineName: "VR",
    shortLabel: "VR",
    nameKey: "indicatorNameVr",
    descriptionKey: "indicatorDescVr",
    pane: "separate",
  }),
  soon({
    id: "emv",
    family: "volume",
    engineName: "EMV",
    shortLabel: "EMV",
    nameKey: "indicatorNameEmv",
    descriptionKey: "indicatorDescEmv",
    pane: "separate",
  }),
  soon({
    id: "vwap",
    family: "volume",
    engineName: "VWAP",
    shortLabel: "VWAP",
    nameKey: "indicatorNameVwap",
    descriptionKey: "indicatorDescVwap",
    pane: "candle",
  }),

  // —— Structure (catalog shell; not wired) ——
  soon({
    id: "swingPoints",
    family: "structure",
    engineName: "SWING",
    shortLabel: "Swing",
    nameKey: "indicatorNameSwing",
    descriptionKey: "indicatorDescSwing",
    pane: "candle",
  }),
  soon({
    id: "equalLevels",
    family: "structure",
    engineName: "EQUAL",
    shortLabel: "EQ",
    nameKey: "indicatorNameEqual",
    descriptionKey: "indicatorDescEqual",
    pane: "candle",
  }),
  soon({
    id: "rangeBox",
    family: "structure",
    engineName: "RANGE",
    shortLabel: "Range",
    nameKey: "indicatorNameRange",
    descriptionKey: "indicatorDescRange",
    pane: "candle",
  }),
];

export function catalogByFamily(
  family: IndicatorFamily,
): IndicatorCatalogEntry[] {
  return INDICATOR_CATALOG.filter((row) => row.family === family);
}

export function familiesWithEntries(): IndicatorFamily[] {
  return INDICATOR_FAMILIES.filter((f) => catalogByFamily(f).length > 0);
}

export function getCatalogEntry(
  id: string,
): IndicatorCatalogEntry | undefined {
  return INDICATOR_CATALOG.find((row) => row.id === id);
}

export function userToggleableIds(): string[] {
  return INDICATOR_CATALOG.filter((r) => !r.alwaysOn && !r.comingSoon).map(
    (r) => r.id,
  );
}

/**
 * Whether enabling `nextId` is allowed given currently enabled user toggles.
 * Unknown / comingSoon ids are rejected. Already-on / alwaysOn always allowed.
 */
export function canEnableIndicator(
  enabledUserIds: ReadonlySet<string>,
  nextId: string,
  max: number = MAX_USER_INDICATORS,
): boolean {
  const entry = getCatalogEntry(nextId);
  if (!entry || entry.comingSoon) return false;
  if (entry.alwaysOn) return true;
  if (enabledUserIds.has(nextId)) return true;
  const count = [...enabledUserIds].filter((id) => {
    const row = getCatalogEntry(id);
    return Boolean(row && !row.alwaysOn && !row.comingSoon);
  }).length;
  return count < max;
}

export function countEnabledUserIndicators(
  flags: Record<string, boolean | undefined>,
): number {
  return userToggleableIds().filter((id) => flags[id]).length;
}
