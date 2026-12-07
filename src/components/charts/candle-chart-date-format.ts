import type { FormatDate, FormatDateParams } from "klinecharts";

/**
 * Locale-aware chart date formatting.
 *
 * Uses klinecharts' `dateTimeFormat` (bound to chart timezone via setTimezone)
 * so axis/tooltip stay aligned with venue vs local preference.
 */

type DateParts = {
  y: string;
  m: string;
  d: string;
  H: string;
  M: string;
  S: string;
};

const FULL_DATE_LAYOUTS: Record<string, (p: DateParts) => string> = {
  en: (p) => `${p.m}/${p.d}/${p.y}`,
  ms: (p) => `${p.m}/${p.d}/${p.y}`,
  de: (p) => `${p.d}.${p.m}.${p.y}`,
  fr: (p) => `${p.d}/${p.m}/${p.y}`,
  es: (p) => `${p.d}/${p.m}/${p.y}`,
  th: (p) => `${p.d}/${p.m}/${p.y}`,
};

const SHORT_DATE_LAYOUTS: Record<string, (p: DateParts) => string> = {
  en: (p) => `${p.m}/${p.d}`,
  ms: (p) => `${p.m}/${p.d}`,
  de: (p) => `${p.d}.${p.m}`,
  fr: (p) => `${p.d}/${p.m}`,
  es: (p) => `${p.d}/${p.m}`,
  th: (p) => `${p.d}/${p.m}`,
};

const FULL_DEFAULT = (p: DateParts) => `${p.y}-${p.m}-${p.d}`;
const SHORT_DEFAULT = (p: DateParts) => `${p.m}-${p.d}`;

const TOKEN_RE = /YYYY|MM|DD|HH|mm|ss/g;

function partsFromFormat(
  dateTimeFormat: Intl.DateTimeFormat,
  timestamp: number,
): DateParts {
  const bag = Object.fromEntries(
    dateTimeFormat
      .formatToParts(new Date(timestamp))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  return {
    y: bag.year ?? "0000",
    m: (bag.month ?? "00").padStart(2, "0"),
    d: (bag.day ?? "00").padStart(2, "0"),
    H: (bag.hour ?? "00").padStart(2, "0"),
    M: (bag.minute ?? "00").padStart(2, "0"),
    S: (bag.second ?? "00").padStart(2, "0"),
  };
}

export function createChartFormatDate(locale: string): FormatDate {
  const key = locale.slice(0, 2).toLowerCase();
  const full = FULL_DATE_LAYOUTS[key] ?? FULL_DEFAULT;
  const short = SHORT_DATE_LAYOUTS[key] ?? SHORT_DEFAULT;
  return ({ timestamp, template, dateTimeFormat }: FormatDateParams) => {
    const parts = partsFromFormat(dateTimeFormat, timestamp);
    let result = template;
    if (/YYYY[-/.]MM[-/.]DD/.test(result)) {
      result = result.replace(/YYYY[-/.]MM[-/.]DD/, full(parts));
    } else if (/MM[-/.]DD/.test(result)) {
      result = result.replace(/MM[-/.]DD/, short(parts));
    }
    return result.replace(TOKEN_RE, (token) => {
      switch (token) {
        case "YYYY":
          return parts.y;
        case "MM":
          return parts.m;
        case "DD":
          return parts.d;
        case "HH":
          return parts.H;
        case "mm":
          return parts.M;
        case "ss":
          return parts.S;
        default:
          return token;
      }
    });
  };
}
