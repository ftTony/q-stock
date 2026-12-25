/**
 * Review process desk types. Live data: FastAPI `GET /api/v1/review/process`.
 */
import type { DeviationFlag } from "@/lib/review/deviation";

export type ReviewPeriod = "day" | "week";

export type ProcessFill = {
  id: string;
  symbol: string;
  assetType: string;
  side: "buy" | "sell";
  qty: number;
  filledPrice: number | null;
  filledAt: string | null;
  createdAt: string;
  strategyId: string | null;
  strategyName: string | null;
  emotionTags: string[];
  invalidationNote: string | null;
  flags: DeviationFlag[];
};

export type ProcessSummary = {
  fillCount: number;
  taggedCount: number;
  untaggedCount: number;
  taggedPct: number | null;
  emotionTaggedCount: number;
  openPositionCount: number;
  cash: number | null;
};

export type ProcessPayload = {
  period: ReviewPeriod;
  since: string;
  summary: ProcessSummary;
  fills: ProcessFill[];
  positions: Array<{
    symbol: string;
    assetType: string;
    qty: number;
    avgCost: number;
  }>;
};
