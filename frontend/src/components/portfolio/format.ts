import { formatNumber } from "@/lib/format-number";

export function fmtMoney(n: number, locale?: string): string {
  return formatNumber(n, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...(locale ? { locale } : {}),
  });
}
