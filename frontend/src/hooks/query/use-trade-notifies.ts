"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { AssetType } from "@/lib/types";

export type TradeNotifyKind = "placed" | "filled" | "rejected";

export type TradeNotifyItem = {
  id: string;
  orderId: string;
  kind: TradeNotifyKind;
  symbol: string;
  assetType: AssetType;
  side: "buy" | "sell";
  qty: number;
  price: number | null;
  rejectReason: string | null;
  createdAt: string;
  readAt: string | null;
};

type TradeNotifiesResponse = {
  items: TradeNotifyItem[];
  unreadCount: number;
};

export function useTradeNotifies(opts?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  return useQuery({
    queryKey: queryKeys.tradeNotifies.list,
    enabled: opts?.enabled ?? true,
    refetchInterval: opts?.refetchInterval,
    queryFn: () => fetchJson<TradeNotifiesResponse>("/api/trade-notifies"),
  });
}

export function useMarkTradeNotifiesRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { ids?: string[]; all?: boolean }) =>
      fetchJson<{ updated: number }>("/api/trade-notifies/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.tradeNotifies.all });
    },
  });
}
