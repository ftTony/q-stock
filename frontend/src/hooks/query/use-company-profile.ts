"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { CompanyData } from "@/lib/company";
import {
  SYMBOL_JSON_TTL,
  companyCacheKey,
  peekJsonCache,
  readJsonCache,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import type { AssetType } from "@/lib/types";

/** Company profile (logo / brief). Long stale — for search preview & profile tabs. */
export function useCompanyProfile(
  symbol: string,
  assetType: AssetType,
  locale: string,
  opts?: { enabled?: boolean },
) {
  const qc = useQueryClient();
  const sym = symbol.toUpperCase().trim();
  const enabled =
    (opts?.enabled ?? true) && Boolean(sym) && assetType !== "crypto";
  const key = queryKeys.symbol.company(assetType, sym, locale);
  const cacheKey = companyCacheKey(assetType, sym, locale);
  const cached = peekJsonCache<CompanyData>(cacheKey, SYMBOL_JSON_TTL.company);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void readJsonCache<CompanyData>(cacheKey, SYMBOL_JSON_TTL.company).then(
      (hit) => {
        if (cancelled || !hit) return;
        qc.setQueryData<CompanyData>(key, (prev) => prev ?? hit);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [cacheKey, enabled, key, qc]);

  return useQuery({
    queryKey: key,
    enabled,
    staleTime: 6 * 3600_000,
    gcTime: 24 * 3600_000,
    initialData: cached ?? undefined,
    // Treat memory hit as fresh so remounts don't re-hit the network.
    initialDataUpdatedAt: cached ? Date.now() : undefined,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const fromDisk = await readJsonCache<CompanyData>(
        cacheKey,
        SYMBOL_JSON_TTL.company,
      );
      if (fromDisk?.profile || fromDisk?.officers?.length) {
        return fromDisk;
      }
      const data = await fetchJson<CompanyData>(
        `/api/company?symbol=${encodeURIComponent(sym)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}`,
      );
      if (data?.profile || data?.officers?.length) {
        void writeJsonCache(cacheKey, data);
      }
      return data;
    },
  });
}
