"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";
import {
  formatCompactAmount,
  formatDate,
  formatDateTime,
  formatNumber,
  type FormatCompactOpts,
  type FormatTimeOpts,
} from "@/lib/format-number";
import { formatToolNumber } from "@/lib/tools/catalog";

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
    (n: number) =>
      format(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [format],
  );
}

/** Locale-bound compact volume / market-cap (万/亿/万亿 or K/M/B/T). */
export function useCompactAmountFormatter() {
  const locale = useLocale();
  return useCallback(
    (value: number | null | undefined, opts?: Omit<FormatCompactOpts, "locale">) =>
      formatCompactAmount(value, { ...opts, locale }),
    [locale],
  );
}

/** Locale-bound tool calculator number (grouping + decimals). */
export function useFormatToolNumber() {
  const locale = useLocale();
  return useCallback(
    (value: number, digits = 2) => formatToolNumber(value, digits, locale),
    [locale],
  );
}

/** Locale-bound calendar date (year/month/day order follows locale). */
export function useDateFormatter() {
  const locale = useLocale();
  return useCallback(
    (value: Date | number | string) => formatDate(value, { locale }),
    [locale],
  );
}

/** Locale-bound date+time with optional market zone. */
export function useDateTimeFormatter() {
  const locale = useLocale();
  return useCallback(
    (value: Date | number | string, opts?: Omit<FormatTimeOpts, "locale">) =>
      formatDateTime(value, { ...opts, locale }),
    [locale],
  );
}
