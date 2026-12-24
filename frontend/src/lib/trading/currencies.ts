import type { AssetType } from "@/lib/types";

export const PAPER_CURRENCIES = ["USD", "HKD", "CNY", "USDT"] as const;
export type PaperCurrency = (typeof PAPER_CURRENCIES)[number];

export function quoteCurrencyFor(assetType: AssetType): PaperCurrency {
  switch (assetType) {
    case "stock":
      return "USD";
    case "hk":
      return "HKD";
    case "cn":
      return "CNY";
    case "crypto":
      return "USDT";
  }
}

export function isPaperCurrency(value: string): value is PaperCurrency {
  return (PAPER_CURRENCIES as readonly string[]).includes(value);
}

/** True iff exactly one side is USD and both are paper currencies. */
export function isUsdHubPair(from: PaperCurrency, to: PaperCurrency): boolean {
  if (from === to) return false;
  return (from === "USD") !== (to === "USD");
}
