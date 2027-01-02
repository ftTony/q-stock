"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import type { AssetType } from "@/lib/types";

export type ResearchCardListItem = {
  id: string;
  symbol: string;
  assetType: AssetType;
  whyWatch: string;
  question: string;
  watchConditions: string;
  risks: string;
  reviewAt: string | null;
};

type ResearchCardsListResponse = {
  cards: ResearchCardListItem[];
  limit: number;
  count: number;
};

export function useResearchCards(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["research-cards"],
    enabled: opts?.enabled ?? true,
    queryFn: () => fetchJson<ResearchCardsListResponse>("/api/research-cards"),
  });
}
