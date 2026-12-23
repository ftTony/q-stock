"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";

export type MiningFactor = {
  id: string;
  group: string;
  name: string;
  params?: Record<string, number>;
  defaultSelected?: boolean;
};

export type MiningJob = {
  id: string;
  status: string;
  config: Record<string, unknown>;
  result: {
    ranking?: Array<{
      id: string;
      name?: string;
      direction?: string | null;
      score?: number | null;
      ic?: number | null;
      ir?: number | null;
      coverage?: number | null;
      status?: string;
      selected?: boolean;
    }>;
    correlation?: {
      status?: string;
      ids?: string[];
      matrix?: Array<Array<number | null>>;
    };
    finalists?: string[];
    walkForward?: {
      status?: string;
      folds?: Array<{
        fold: number;
        metrics: { totalReturnPct?: number; maxDrawdownPct?: number };
      }>;
      message?: string;
    };
    disclaimer?: string;
  } | null;
  error: string | null;
  createdAt?: string;
};

export function useMiningCatalog(enabled: boolean) {
  return useQuery({
    queryKey: ["strategy-mining-catalog"],
    enabled,
    queryFn: () =>
      fetchJson<{
        factors: MiningFactor[];
        maxSymbols: number;
        maxFactors?: number;
      }>("/api/strategies/mining/catalog"),
    staleTime: 60_000,
  });
}

export function useMiningJob(jobId: string | null) {
  return useQuery({
    queryKey: ["strategy-mining-job", jobId],
    enabled: Boolean(jobId),
    queryFn: () =>
      fetchJson<{ job: MiningJob }>(
        `/api/strategies/mining/jobs/${encodeURIComponent(jobId!)}`,
      ),
    refetchInterval: (q) => {
      const status = q.state.data?.job?.status;
      return status === "pending" || status === "running" ? 2000 : false;
    },
  });
}

export function useCreateMiningJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      fetchJson<{ job: MiningJob }>("/api/strategies/mining/jobs", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["strategy-mining-job"] });
    },
  });
}

export function useAdoptMiningFactor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { jobId: string; factorId: string; name?: string }) =>
      fetchJson<{ strategy: { id: string; name: string } }>(
        "/api/strategies/mining/adopt",
        {
          method: "POST",
          body: JSON.stringify(body),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["strategies"] });
    },
  });
}
