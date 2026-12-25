export type PaperRiskSettingsDto = {
  maxPositionPctPerSymbol: number;
  maxGrossExposurePct: number;
  maxDailyLossPct: number;
  maxOrderNotionalPct: number | null;
  softOnly: boolean;
  requireEmotionCheck: boolean;
};

export function serializeRiskSettings(row: {
  maxPositionPctPerSymbol: number;
  maxGrossExposurePct: number;
  maxDailyLossPct: number;
  maxOrderNotionalPct: number | null;
  softOnly: boolean;
  requireEmotionCheck: boolean;
}): PaperRiskSettingsDto {
  return {
    maxPositionPctPerSymbol: row.maxPositionPctPerSymbol,
    maxGrossExposurePct: row.maxGrossExposurePct,
    maxDailyLossPct: row.maxDailyLossPct,
    maxOrderNotionalPct: row.maxOrderNotionalPct,
    softOnly: row.softOnly,
    requireEmotionCheck: row.requireEmotionCheck,
  };
}
