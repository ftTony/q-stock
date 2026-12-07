import type { FormatDate, FormatDateParams, PeriodType } from "klinecharts";

/**
 * Locale-aware chart date formatting.
 *
 * Uses klinecharts' `dateTimeFormat` (bound to chart timezone via setTimezone)
 * so axis/tooltip stay aligned with venue vs local preference.
 *
 * `getPeriodType` is our resolution→period mapping (not chart.getPeriod). Day+
 * periods always render calendar dates — never bare `HH:mm` — so venue-midnight
 * daily bars don't collapse the x-axis to a row of `00:00`.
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

const DAY_OR_ABOVE: ReadonlySet<PeriodType> = new Set([
  "day",
  "week",
  "month",
  "year",
]);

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
  // Some engines emit "24" for midnight with hour12:false; normalize like klinecharts.
  const hourRaw = bag.hour === "24" ? "00" : (bag.hour ?? "00");
  return {
    y: bag.year ?? "0000",
    m: (bag.month ?? "00").padStart(2, "0"),
    d: (bag.day ?? "00").padStart(2, "0"),
    H: hourRaw.padStart(2, "0"),
    M: (bag.minute ?? "00").padStart(2, "0"),
    S: (bag.second ?? "00").padStart(2, "0"),
  };
}

/** Match klinecharts PeriodTypeXAxisFormat / CrosshairTooltipFormat for day+. */
export function dateTemplateForPeriod(
  periodType: PeriodType,
  kind: "xAxis" | "tooltip" | "crosshair",
): string {
  if (periodType === "year") return "YYYY";
  if (periodType === "month") return "YYYY-MM";
  if (kind === "xAxis" && (periodType === "day" || periodType === "week")) {
    return "YYYY-MM-DD";
  }
  // tooltip / crosshair for day & week — date only (no midnight clock).
  return "YYYY-MM-DD";
}

function resolveTemplate(
  template: string,
  type: FormatDateParams["type"],
  getPeriodType?: () => PeriodType | null | undefined,
): string {
  const periodType = getPeriodType?.();
  if (!periodType || !DAY_OR_ABOVE.has(periodType)) return template;
  // Intraday-looking templates on a daily+ chart → force calendar date.
  if (
    template === "HH:mm" ||
    template === "HH:mm:ss" ||
    /HH|mm|ss/.test(template)
  ) {
    return dateTemplateForPeriod(periodType, type);
  }
  return template;
}

export function createChartFormatDate(
  locale: string,
  getPeriodType?: () => PeriodType | null | undefined,
): FormatDate {
  const key = locale.slice(0, 2).toLowerCase();
  const full = FULL_DATE_LAYOUTS[key] ?? FULL_DEFAULT;
  const short = SHORT_DATE_LAYOUTS[key] ?? SHORT_DEFAULT;
  return ({ timestamp, template, dateTimeFormat, type }: FormatDateParams) => {
    const parts = partsFromFormat(dateTimeFormat, timestamp);
    let result = resolveTemplate(template, type, getPeriodType);
    if (/YYYY[-/.]MM[-/.]DD/.test(result)) {
      result = result.replace(/YYYY[-/.]MM[-/.]DD/, full(parts));
    } else if (/YYYY[-/.]MM/.test(result)) {
      result = result.replace(
        /YYYY[-/.]MM/,
        key === "en" || key === "ms"
          ? `${parts.m}/${parts.y}`
          : `${parts.y}-${parts.m}`,
      );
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
