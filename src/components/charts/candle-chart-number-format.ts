import type { ThousandsSeparator } from "klinecharts";

/**
 * Locale-aware chart number formatting for prices / volumes.
 *
 * klinecharts only exposes `thousandsSeparator.format` as the single channel
 * for Y-axis ticks, crosshair, tooltip OHLC/volume/change and price marks.
 * Its built-in implementation inserts `,` as the group sign but hardcodes `.`
 * as the decimal point, so German `1.234,56` can never be produced by just
 * changing `sign`. We fully override `format` instead: regroup the integer
 * part with the locale's group separator and swap the decimal point, while
 * preserving the fraction digits klinecharts already fixed via pricePrecision.
 */

type Seps = { group: string; decimal: string };

const cache = new Map<string, Seps>();

function separators(locale: string): Seps {
  const cached = cache.get(locale);
  if (cached) return cached;
  let seps: Seps = { group: ",", decimal: "." };
  try {
    const parts = new Intl.NumberFormat(locale).formatToParts(1234.5);
    seps = {
      group: parts.find((p) => p.type === "group")?.value ?? ",",
      decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
    };
  } catch {
    // Invalid BCP 47 tag — fall back to the western default.
  }
  cache.set(locale, seps);
  return seps;
}

export function createChartThousandsFormat(
  locale: string,
): ThousandsSeparator["format"] {
  const { group, decimal } = separators(locale);
  return (value) => {
    const raw = String(value);
    const negative = raw.startsWith("-");
    const body = negative ? raw.slice(1) : raw;
    const dot = body.indexOf(".");
    const intPart = dot >= 0 ? body.slice(0, dot) : body;
    const fracPart = dot >= 0 ? body.slice(dot + 1) : "";

    let grouped = intPart;
    if (/^\d+$/.test(intPart) && group) {
      grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, group);
    }
    const out = fracPart ? `${grouped}${decimal}${fracPart}` : grouped;
    return negative ? `-${out}` : out;
  };
}

/** Group sign for the active locale (passed alongside `format`). */
export function chartGroupSign(locale: string): string {
  return separators(locale).group;
}
