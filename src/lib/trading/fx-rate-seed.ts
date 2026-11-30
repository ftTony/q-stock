import type { PaperCurrency } from "@/lib/trading/currencies";

/** Static teaching mid rates: quote per 1 base (USD hub). */
export const TEACHING_FX_SEED: Array<{
  base: PaperCurrency;
  quote: PaperCurrency;
  rate: number;
  asOfDate: string;
  source: string;
}> = [
  {
    base: "USD",
    quote: "HKD",
    rate: 7.8,
    asOfDate: "1970-01-01",
    source: "teaching-seed",
  },
  {
    base: "USD",
    quote: "CNY",
    rate: 7.2,
    asOfDate: "1970-01-01",
    source: "teaching-seed",
  },
  {
    base: "USD",
    quote: "USDT",
    rate: 1.0,
    asOfDate: "1970-01-01",
    source: "teaching-seed",
  },
];
