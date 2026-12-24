import { formatPrice } from "@/lib/format-number";
import type { RecentSymbol } from "@/lib/symbol/recent-symbols";

export type RecentTabQuoteHint = {
  price: number;
  percentChange: number;
};

/**
 * Native `title` for a recent symbol tab: name · price ±pct%
 * (no “最新” wording — last known quote price + day change).
 */
export function recentTabHoverTitle(
  item: RecentSymbol,
  companyName: string | undefined,
  quote: RecentTabQuoteHint | null | undefined,
  locale?: string,
): string {
  const custom = item.label?.trim();
  const name = companyName?.trim();
  const head = custom
    ? `${custom} · ${item.symbol}`
    : name && name.toUpperCase() !== item.symbol.toUpperCase()
      ? `${name} · ${item.symbol}`
      : item.symbol;

  if (!quote || !(quote.price > 0)) return head;

  const price = formatPrice(quote.price, quote.price >= 1000 ? 2 : 3, {
    locale,
  });
  const pct = quote.percentChange;
  const pctStr = `${pct > 0 ? "+" : ""}${pct.toFixed(2)}%`;
  return `${head}  ${price}  ${pctStr}`;
}
