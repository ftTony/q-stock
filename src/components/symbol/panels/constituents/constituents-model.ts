/** Shared types and layout constants for the index-constituents table. */

import type { ReactNode } from "react";
import type { IndexConstituent } from "@/lib/market/providers/longbridge-constituents";

export type SortKey =
  | "symbol"
  | "name"
  | "price"
  | "percentChange"
  | "change"
  | "changeSpeed"
  | "volume"
  | "turnover"
  | "turnoverRate"
  | "amplitude"
  | "volumeRatio"
  | "peTtm"
  | "pb"
  | "dividendYieldTtm"
  | "dividendTtm"
  | "payoutRatio"
  | "marketCap"
  | "circulatingMarketCap"
  | "open"
  | "prevClose"
  | "high"
  | "low"
  | "bid"
  | "ask"
  | "bidVol"
  | "askVol";

export type SortDir = "asc" | "desc";

export type Column = {
  id: string;
  key: SortKey | null;
  label: string;
  render: (row: IndexConstituent) => ReactNode;
};

export type Layout = { order: string[]; widths: Record<string, number> };

export const TEXT_SORT_KEYS = new Set<SortKey>(["symbol", "name"]);
export const STORAGE_KEY = "q-stock:index-constituents-layout";

const DEFAULT_WIDTHS: Record<string, number> = {
  symbol: 86,
  name: 144,
  price: 84,
  percentChange: 88,
  change: 78,
  changeSpeed: 84,
  volume: 88,
  turnover: 92,
  turnoverRate: 84,
  amplitude: 80,
  volumeRatio: 78,
  peTtm: 88,
  pb: 72,
  dividendYieldTtm: 96,
  dividendTtm: 84,
  payoutRatio: 88,
  marketCap: 96,
  circulatingMarketCap: 108,
  open: 80,
  prevClose: 84,
  high: 80,
  low: 80,
  bid: 80,
  ask: 80,
  bidVol: 84,
  askVol: 84,
};

export const DEFAULT_ORDER = Object.keys(DEFAULT_WIDTHS);

export function defaultWidth(id: string): number {
  return DEFAULT_WIDTHS[id] ?? 96;
}

export function loadLayout(): Layout {
  const fallback: Layout = { order: DEFAULT_ORDER, widths: DEFAULT_WIDTHS };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Layout>;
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

/**
 * Virtual list tuning.
 * `ROW_HEIGHT_FALLBACK` is used until the first row is measured. `ROW_OVERSCAN`
 * is deliberately generous: a fast fling can cross dozens of rows in a single
 * frame, and the extra rendered rows keep the viewport filled until the next
 * synchronized commit lands.
 */
export const ROW_HEIGHT_FALLBACK = 38;
export const ROW_OVERSCAN = 16;
