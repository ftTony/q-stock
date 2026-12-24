import type { AssetType } from "@/lib/types";
import type { AnalysisTableRow } from "@/components/analysis/types";

export type AnalysisAlertTarget = {
  symbol: string;
  assetType: AssetType;
  defaultPrice?: string;
} | null;

/** Prefill alert modal from a rank-table row (same as watchlist context). */
export function analysisAlertTargetFromRow(
  item: AnalysisTableRow,
): NonNullable<AnalysisAlertTarget> {
  const px = item.price;
  return {
    symbol: item.symbol,
    assetType: item.assetType,
    defaultPrice:
      typeof px === "number" && px > 0
        ? String(Number(px.toFixed(4)))
        : undefined,
  };
}
