import { formatCompactAmount, formatNumber } from "@/lib/format-number";

export function fmtPx(n: number | null | undefined, locale?: string) {
  if (n == null || !(n > 0)) return "—";
  return formatNumber(n, { locale, maximumFractionDigits: 3 });
}

/** Normalize provider IV (decimal or percent) to percent units. */
export function ivToPct(iv: number): number {
  return iv > 2 ? iv : iv * 100;
}

export function fmtIv(iv: number | null | undefined, locale?: string) {
  if (iv == null || !(iv > 0)) return null;
  return formatNumber(ivToPct(iv), { locale, maximumFractionDigits: 1 });
}

/**
 * Chain header contract counts — locale compact units (万 / K…).
 */
export function fmtContractCount(n: number, locale?: string) {
  if (!(n > 0)) {
    return formatNumber(0, { locale, maximumFractionDigits: 0 });
  }
  if (n >= 1_000) {
    return formatCompactAmount(n, { locale, maximumFractionDigits: 2 });
  }
  return formatNumber(n, { locale, maximumFractionDigits: 0 });
}

export function fmtGreek(n: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return formatNumber(n, { maximumFractionDigits: 4 });
}

export function fmtPct(n: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${formatNumber(n * 100, { maximumFractionDigits: 1 })}%`;
}

/** For values already expressed in percent units (e.g. annualised returns). */
export function fmtPctOf(n: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${formatNumber(n, { maximumFractionDigits: 1 })}%`;
}

export function fmtBreakeven(n: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return formatNumber(n, { maximumFractionDigits: 2 });
}

export function fmtCount(n: number | null | undefined) {
  if (n == null || !(n > 0)) return "—";
  return formatNumber(n, { maximumFractionDigits: 0 });
}

export function fmtMid(bid: number | null | undefined, ask: number | null | undefined) {
  if (bid == null || ask == null || !(bid > 0) || !(ask > 0)) return "—";
  return formatNumber((bid + ask) / 2, { maximumFractionDigits: 3 });
}

export function chgLabel(chg: number | null | undefined) {
  if (chg == null || !Number.isFinite(chg)) return "—";
  const sign = chg > 0 ? "+" : "";
  return `${sign}${formatNumber(chg, { maximumFractionDigits: 1 })}%`;
}

export function chgTone(chg: number | null | undefined) {
  if (chg == null || !Number.isFinite(chg) || chg === 0) return "";
  return chg > 0 ? "text-[var(--up)]" : "text-[var(--down)]";
}
