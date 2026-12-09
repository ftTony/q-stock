import { getBoundStrategyId } from "@/components/symbol/plan/symbol-plan-binding";
import type { AssetType } from "@/lib/types";

type ReviseOrderHint = {
  strategyId: string | null;
  status: string;
  filledAt: string | null;
  createdAt: string;
};

/** Prefer live bound id, then localStorage binding, then newest tagged fill. */
export function resolveReviseStrategyId(
  assetType: AssetType,
  symbol: string,
  orders: ReadonlyArray<ReviseOrderHint>,
  preferStrategyId?: string | null,
): string | null {
  if (preferStrategyId) return preferStrategyId;
  const bound = getBoundStrategyId(assetType, symbol);
  if (bound) return bound;
  let bestId: string | null = null;
  let bestTs = -1;
  for (const o of orders) {
    if (!o.strategyId) continue;
    if (o.status === "cancelled" || o.status === "rejected") continue;
    const ts = Date.parse(o.filledAt || o.createdAt) || 0;
    if (ts >= bestTs) {
      bestTs = ts;
      bestId = o.strategyId;
    }
  }
  return bestId;
}
