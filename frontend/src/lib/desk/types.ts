import type { AssetType, CandleResolution } from "@/lib/types";

export type DeskWidgetType =
  | "chart"
  | "quote"
  | "timesales"
  | "orderbook"
  | "options"
  | "fundamentals"
  | "funds"
  | "news"
  | "watchlist"
  | "screener"
  | "clock"
  | "constituents"
  | "quote-list"
  | "market-movers"
  | "market-breadth"
  | "heatmap"
  | "market-indices"
  | "hot-sectors"
  | "sector-list"
  | "positions"
  | "account"
  | "asset-analysis"
  | "orders-today"
  | "orders-history"
  | "fills-today"
  | "trade-ticket"
  | "table-order"
  | "basket-trade"
  | "grid-trade"
  | "market-depth";

export type DeskWidgetCategory =
  | "symbol"
  | "market"
  | "general"
  | "trade"
  | "assets"
  | "news";

export type DeskGridItem = {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
};

export type DeskWidget = {
  id: string;
  type: DeskWidgetType;
  symbol?: string;
  assetType?: AssetType;
  resolution?: CandleResolution;
};

export type DeskLayout = {
  id: string;
  name: string;
  widgets: DeskWidget[];
  grid: DeskGridItem[];
};

export type DeskPersistedState = {
  v: 1;
  layouts: DeskLayout[];
  activeLayoutId: string | null;
};

export type DeskPresetId =
  | "blank"
  | "securities"
  | "multi-symbol"
  | "multi-period";

export type DeskAddWidgetResult =
  | { ok: true; widgetId: string }
  | { ok: false; reason: "layout-cap" | "widget-cap" | "chart-cap" | "no-layout" };
