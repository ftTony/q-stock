"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import {
  buildReplayPaperShadow,
  type ShadowPaperFill,
  type ShadowReplayTrade,
  type ShadowResult,
} from "@/lib/strategy/replay-paper-shadow";
import type { AssetType } from "@/lib/types";

type OrdersResponse = {
  orders: Array<{
    id: string;
    side: string;
    status: string;
    filledAt: string | null;
    strategyId?: string | null;
  }>;
};

export type ReplayShadowInput = {
  replayId: string;
  strategyId: string;
  symbol: string;
  assetType: AssetType;
  rangeFrom: string;
  rangeTo: string;
  trades: ShadowReplayTrade[];
};

/**
 * Loads tagged filled paper orders for a replay window and builds shadow compare.
 * Cached per replayId; enabled only when drawer has complete context.
 */
export function useReplayPaperShadow(
  input: ReplayShadowInput | null,
  enabled = true,
) {
  const ready =
    enabled &&
    Boolean(
      input?.replayId &&
        input.strategyId &&
        input.symbol &&
        input.rangeFrom &&
        input.rangeTo,
    );

  return useQuery({
    queryKey: [
      "strategies",
      "replay-paper-shadow",
      input?.replayId ?? "",
      input?.strategyId ?? "",
    ] as const,
    enabled: ready,
    staleTime: 30_000,
    queryFn: async (): Promise<ShadowResult> => {
      const i = input!;
      const params = new URLSearchParams({
        accountType: "cash",
        status: "filled",
        symbol: i.symbol,
        assetType: i.assetType,
        strategyId: i.strategyId,
        filledFrom: i.rangeFrom,
        filledTo: i.rangeTo,
        take: "100",
      });
      const data = await fetchJson<OrdersResponse>(
        `/api/trading/orders?${params}`,
      );
      const fills: ShadowPaperFill[] = (data.orders ?? [])
        .filter((o) => o.filledAt)
        .map((o) => ({
          id: o.id,
          side: o.side,
          filledAt: o.filledAt!,
        }));
      return buildReplayPaperShadow(i.trades ?? [], fills);
    },
  });
}
