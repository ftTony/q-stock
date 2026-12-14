import type { ScreenerSortField } from "@/lib/market/screener-model";

export type ColumnKey = ScreenerSortField;

export type ScreenerColumn = {
  key: ColumnKey;
  labelKey: string;
  width: number;
  align: "left" | "right";
  /** Formatter used by the table cell renderer. */
  format:
    | "symbol"
    | "name"
    | "price"
    | "plain"
    | "changePct"
    | "change"
    | "compact"
    | "cap"
    | "integer"
    | "percent"
    | "ratio"
    | "pe";
};

/**
 * Column order follows the Futu / Longbridge quote board: code, name, last,
 * change, then the L1 book and daily stats. Extra factor columns (PE TTM,
 * P/B, 5d change) are appended so the screener keeps its existing depth.
 */
export const DEFAULT_COLUMNS: ScreenerColumn[] = [
  { key: "symbol", labelKey: "screenerColSymbol", width: 92, align: "left", format: "symbol" },
  { key: "name", labelKey: "screenerColName", width: 120, align: "left", format: "name" },
  { key: "price", labelKey: "screenerColLast", width: 76, align: "right", format: "price" },
  { key: "change", labelKey: "screenerColChange", width: 76, align: "right", format: "change" },
  { key: "percentChange", labelKey: "screenerColChangePct", width: 84, align: "right", format: "changePct" },
  { key: "marketCap", labelKey: "screenerColMarketCap", width: 92, align: "right", format: "cap" },
  { key: "volume", labelKey: "screenerColVolume", width: 88, align: "right", format: "compact" },
  { key: "turnover", labelKey: "screenerColTurnover", width: 92, align: "right", format: "compact" },
  { key: "bidPrice", labelKey: "screenerColBid", width: 80, align: "right", format: "plain" },
  { key: "askPrice", labelKey: "screenerColAsk", width: 80, align: "right", format: "plain" },
  { key: "bidSize", labelKey: "screenerColBidSize", width: 74, align: "right", format: "integer" },
  { key: "askSize", labelKey: "screenerColAskSize", width: 74, align: "right", format: "integer" },
  { key: "open", labelKey: "screenerColOpen", width: 76, align: "right", format: "price" },
  { key: "previousClose", labelKey: "screenerColPrevClose", width: 78, align: "right", format: "price" },
  { key: "high", labelKey: "screenerColHigh", width: 74, align: "right", format: "price" },
  { key: "low", labelKey: "screenerColLow", width: 74, align: "right", format: "price" },
  { key: "volumeRatio", labelKey: "screenerColVolumeRatio", width: 72, align: "right", format: "ratio" },
  { key: "bidAskRatio", labelKey: "screenerColBidAskRatio", width: 76, align: "right", format: "percent" },
  { key: "amplitude", labelKey: "screenerColAmplitude", width: 76, align: "right", format: "percent" },
  { key: "peStatic", labelKey: "screenerColPeStatic", width: 96, align: "right", format: "pe" },
  { key: "turnoverRate", labelKey: "screenerColTurnoverRate", width: 84, align: "right", format: "percent" },
  { key: "peTtm", labelKey: "screenerColPe", width: 96, align: "right", format: "pe" },
  { key: "pb", labelKey: "screenerColPb", width: 72, align: "right", format: "ratio" },
  { key: "change5d", labelKey: "screenerColChange5d", width: 86, align: "right", format: "percent" },
];

export const DEFAULT_ORDER: string[] = DEFAULT_COLUMNS.map((c) => c.key);

export const DEFAULT_WIDTHS: Record<string, number> = Object.fromEntries(
  DEFAULT_COLUMNS.map((c) => [c.key, c.width]),
);

export function defaultWidth(id: string): number {
  return DEFAULT_WIDTHS[id] ?? 96;
}

/** Bumped when the default column set changes so old orders don't hide new columns. */
export const LAYOUT_KEY = "qstock:screener:layout:v3";

/** Same shape as the constituents layout so the shared table hooks apply. */
export type ScreenerLayout = { order: string[]; widths: Record<string, number> };

export function loadLayout(): ScreenerLayout {
  const fallback: ScreenerLayout = {
    order: [...DEFAULT_ORDER],
    widths: { ...DEFAULT_WIDTHS },
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(LAYOUT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ScreenerLayout>;
    const savedOrder = Array.isArray(parsed.order) ? parsed.order : [];
    const order = [
      ...savedOrder.filter((id) => DEFAULT_ORDER.includes(id)),
      ...DEFAULT_ORDER.filter((id) => !savedOrder.includes(id)),
    ];
    const widths: Record<string, number> = { ...DEFAULT_WIDTHS };
    if (parsed.widths && typeof parsed.widths === "object") {
      for (const [id, value] of Object.entries(parsed.widths)) {
        if (
          id in widths &&
          typeof value === "number" &&
          Number.isFinite(value) &&
          value >= 48 &&
          value <= 420
        ) {
          widths[id] = value;
        }
      }
    }
    return { order, widths };
  } catch {
    return fallback;
  }
}

export function saveLayout(layout: ScreenerLayout): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    /* private mode / quota — layout simply won't persist */
  }
}
