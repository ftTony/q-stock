"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";
import { formatNumber } from "@/lib/format-number";

/**
 * Locale-bound number formatter for client components.
 * Returns a stable `format(n, opts)` bound to the active UI locale so that
 * money / amounts use the locale's thousands separator and decimal point
 * (e.g. 1,234.56 in en/zh, 1.234,56 in de/es/fr).
 */
export function useNumberFormatter() {
  const locale = useLocale();
  return useCallback(
    (value: number, opts?: Intl.NumberFormatOptions) =>
      formatNumber(value, { ...opts, locale }),
    [locale],
  );
}

/** Locale-bound 2-decimal money formatter (no currency symbol). */
export function useMoneyFormatter() {
  const format = useNumberFormatter();
  return useCallback(
    (n: number) => format(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [format],
  );
}
