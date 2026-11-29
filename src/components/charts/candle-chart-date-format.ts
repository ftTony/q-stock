import type { FormatDate, FormatDateParams } from "klinecharts";

/**
 * Locale-aware chart date formatting.
 *
 * klinecharts renders axis/tooltip dates as `YYYY-MM-DD` regardless of the
 * UI language. This maps the template's date tokens into the conventions of
 * the active locale (e.g. US `MM/DD/YYYY` for English, `DD.MM.YYYY` for
 * German), keeping time tokens (`HH:mm`) untouched.
 */

type DateParts = {
  y: string;
  m: string;
  d: string;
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

export function createChartFormatDate(locale: string): FormatDate {
  const key = locale.slice(0, 2).toLowerCase();
  const full = FULL_DATE_LAYOUTS[key] ?? FULL_DEFAULT;
  const short = SHORT_DATE_LAYOUTS[key] ?? SHORT_DEFAULT;
  return ({ timestamp, template }: FormatDateParams) => {
    const d = new Date(timestamp);
    const p2 = (n: number) => String(n).padStart(2, "0");
    const parts: DateParts = {
      y: String(d.getFullYear()),
      m: p2(d.getMonth() + 1),
      d: p2(d.getDate()),
    };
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
          return p2(d.getHours());
        case "mm":
          return p2(d.getMinutes());
        case "ss":
          return p2(d.getSeconds());
        default:
          return token;
      }
    });
  };
}
