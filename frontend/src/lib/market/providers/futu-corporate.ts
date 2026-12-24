/**
 * Futu corporate actions (splits / dividends) via the OpenAPI rehab feed.
 *
 * `corporate-actions/rehab` returns the full action history in one call,
 * including the human-readable description shown by Futu's own app
 * (e.g. "1股派息0.14USD"), so chart markers can match the reference exactly.
 */

import { futuRequest, isFutuConfigured } from "@/lib/market/providers/futu-http";
import { toFutuSymbol } from "@/lib/market/symbols";
import type { CorporateEvent } from "@/lib/market/corporate-events";
import { normalizeSymbol } from "@/lib/market/symbols";
import type { AssetType } from "@/lib/types";

type RehabRow = {
  ex_div_date?: string;
  action_types?: string[];
  desc_sc?: string;
  desc_tc?: string;
  desc_en?: string;
  split_base?: number | null;
  split_ert?: number | null;
  per_cash_div?: number | null;
  special_dividend?: number | null;
};

function parseDate(value: string | undefined): number | null {
  if (!value) return null;
  // "YYYY-MM-DD" from rehab; also tolerate "YYYY/MM/DD".
  const m = value.match(/(\d{4})[-/](\d{2})[-/](\d{2})/);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 1000;
  return Number.isFinite(t) ? t : null;
}

/** Pick Futu rehab copy for the active locale (SC / TC / EN). */
function describe(row: RehabRow, locale: string): string | undefined {
  const loc = locale.toLowerCase();
  const d = loc.startsWith("zh-tw") || loc.startsWith("zh-hk")
    ? row.desc_tc || row.desc_sc || row.desc_en
    : loc.startsWith("zh")
      ? row.desc_sc || row.desc_tc || row.desc_en
      : row.desc_en || row.desc_sc || row.desc_tc;
  return d?.trim() || undefined;
}

/**
 * Fetch corporate actions from Futu for an equity symbol.
 * Returns [] when Futu is not configured or the request fails (decorative).
 */
export async function futuCorporateEvents(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  locale = "en",
): Promise<CorporateEvent[]> {
  if (!isFutuConfigured()) return [];
  const code = toFutuSymbol(normalizeSymbol(symbol, assetType), assetType);
  try {
    const res = await futuRequest<{ rehabs?: RehabRow[] }>(
      "GET",
      `/api/v1.0/quote/${encodeURIComponent(code)}/corporate-actions/rehab`,
      { query: { divi_mode: "include_divi" } },
    );
    const out: CorporateEvent[] = [];
    for (const row of res.data?.rehabs ?? []) {
      const time = parseDate(row.ex_div_date);
      if (time == null || time < from || time > to) continue;
      const types = row.action_types ?? [];
      const isSplit = types.includes("SPLIT");
      const isJoin = types.includes("JOIN");
      const isDiv = types.includes("DIVIDEND") || types.includes("SPECIALDIVIDEND");
      if (!isSplit && !isJoin && !isDiv) continue;

      let kind: CorporateEvent["kind"];
      let factor: number;
      if (isSplit || isJoin) {
        const base = Number(row.split_base);
        const ert = Number(row.split_ert);
        const ratio = base > 0 && ert > 0 ? ert / base : 1;
        // SPLIT: 1 → N (price ÷ N) → factor = N ; JOIN: reverse.
        kind = isSplit ? "split" : "reverseSplit";
        factor = isSplit ? ratio : 1 / (ratio || 1);
      } else {
        kind = "exDividend";
        const cash = Number(row.per_cash_div ?? row.special_dividend ?? 0);
        // Detail carries the exact payout; factor stays neutral for labeling.
        factor = 1;
        void cash;
      }
      out.push({ time, kind, factor, detail: describe(row, locale) });
    }
    return out.sort((a, b) => a.time - b.time);
  } catch {
    return [];
  }
}
