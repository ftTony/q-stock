"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import type { EquitySession, VenueSessionStatus } from "@/lib/market/session";

export type MarketSessionPayload = EquitySession & {
  venues?: {
    stock: VenueSessionStatus;
    hk: VenueSessionStatus;
    cn: VenueSessionStatus;
  };
};

const EMPTY: EquitySession = {
  usOpen: false,
  hkOpen: false,
  cnOpen: false,
  anyOpen: false,
};

export function useMarketSessionQuery() {
  return useQuery({
    queryKey: ["market", "session"],
    queryFn: () => fetchJson<MarketSessionPayload>("/api/market/session"),
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useMarketSessionEquity(): EquitySession {
  const q = useMarketSessionQuery();
  return q.data
    ? {
        usOpen: q.data.usOpen,
        hkOpen: q.data.hkOpen,
        cnOpen: q.data.cnOpen,
        anyOpen: q.data.anyOpen,
      }
    : EMPTY;
}
