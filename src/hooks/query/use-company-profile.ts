"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import type { CompanyData } from "@/lib/company";
import type { AssetType } from "@/lib/types";

/** Company profile (logo / brief). Long stale — for search preview & profile tabs. */
export function useCompanyProfile(
  symbol: string,
  assetType: AssetType,
  locale: string,
  opts?: { enabled?: boolean },
) {
  const enabled =
    (opts?.enabled ?? true) &&
    Boolean(symbol.trim()) &&
    assetType !== "crypto";

  return useQuery({
    queryKey: queryKeys.symbol.company(assetType, symbol, locale),
    enabled,
    staleTime: 6 * 3600_000,
    queryFn: () =>
      fetchJson<CompanyData>(
        `/api/company?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}`,
      ),
  });
}
