"use client";

import { useQuery } from "@tanstack/react-query";

export type EquitySnapshotDto = {
  asOfDate: string;
  equity: number;
  cashUsd: number;
  positionsValueUsd: number;
  borrowedUsd: number;
  source: string;
};

export function useEquityCalendar(
  from: string,
  to: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["trading", "equity-calendar", from, to],
    enabled: enabled && Boolean(from && to),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await fetch(
        `/api/trading/equity-calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      if (!res.ok) throw new Error("Failed to load equity calendar");
      return res.json() as Promise<{
        snapshots: EquitySnapshotDto[];
        pnlByDay: Record<string, number | null>;
      }>;
    },
  });
}
