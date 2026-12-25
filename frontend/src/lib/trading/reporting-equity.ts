import type { PaperCurrency } from "@/lib/trading/currencies";
import { quoteCurrencyFor } from "@/lib/trading/currencies";
import { TEACHING_FX_SEED } from "@/lib/trading/fx-rate-seed";
import { resolveTeachingRateFromRows } from "@/lib/trading/fx-rate-math";
import type { AssetType } from "@/lib/types";

/**
 * rates: foreign currency → USD per 1 foreign unit? No —
 * map key is currency, value is "units of currency per 1 USD" (same as teaching USD→CCY rate).
 * So USD value = balance / rate for non-USD; USD balance as-is.
 */
export function sumWalletsInReportingUsd(
  wallets: Array<{ currency: PaperCurrency; balance: number }>,
  ratesPerUsd: Map<string, number>,
): number {
  let total = 0;
  for (const w of wallets) {
    if (w.currency === "USD") {
      total += w.balance;
      continue;
    }
    const perUsd = ratesPerUsd.get(w.currency);
    if (perUsd == null || !(perUsd > 0)) continue;
    total += w.balance / perUsd;
  }
  return total;
}

/** Teaching mid rates from seed (no DB). */
export function loadUsdCrossRates(onDay: Date = new Date()): Map<string, number> {
  const map = new Map<string, number>();
  for (const ccy of ["HKD", "CNY", "USDT"] as const) {
    const q = resolveTeachingRateFromRows("USD", ccy, TEACHING_FX_SEED, onDay);
    map.set(ccy, q.rate);
  }
  return map;
}

export function positionNotionalReportingUsd(
  assetType: AssetType,
  qty: number,
  price: number,
  ratesPerUsd: Map<string, number>,
): number {
  const ccy = quoteCurrencyFor(assetType);
  const native = qty * price;
  if (ccy === "USD") return native;
  const perUsd = ratesPerUsd.get(ccy);
  if (perUsd == null || !(perUsd > 0)) return native;
  return native / perUsd;
}
