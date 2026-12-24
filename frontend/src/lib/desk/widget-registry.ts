import type {
  DeskWidgetCategory,
  DeskWidgetType,
} from "@/lib/desk/types";

export type DeskWidgetCatalogEntry = {
  type: DeskWidgetType;
  category: DeskWidgetCategory;
  labelKey: string;
  /** Real implementation vs placeholder tile. */
  implemented: boolean;
  isChart: boolean;
};

export const DESK_WIDGET_CATALOG: DeskWidgetCatalogEntry[] = [
  {
    type: "chart",
    category: "symbol",
    labelKey: "widgetChart",
    implemented: true,
    isChart: true,
  },
  {
    type: "quote",
    category: "symbol",
    labelKey: "widgetQuote",
    implemented: true,
    isChart: false,
  },
  {
    type: "timesales",
    category: "symbol",
    labelKey: "widgetTimesales",
    implemented: true,
    isChart: false,
  },
  {
    type: "orderbook",
    category: "symbol",
    labelKey: "widgetOrderbook",
    implemented: true,
    isChart: false,
  },
  {
    type: "options",
    category: "symbol",
    labelKey: "widgetOptions",
    implemented: true,
    isChart: false,
  },
  {
    type: "fundamentals",
    category: "symbol",
    labelKey: "widgetFundamentals",
    implemented: true,
    isChart: false,
  },
  {
    type: "funds",
    category: "symbol",
    labelKey: "widgetFunds",
    implemented: true,
    isChart: false,
  },
  {
    type: "constituents",
    category: "market",
    labelKey: "widgetConstituents",
    implemented: true,
    isChart: false,
  },
  {
    type: "quote-list",
    category: "market",
    labelKey: "widgetQuoteList",
    implemented: true,
    isChart: false,
  },
  {
    type: "market-movers",
    category: "market",
    labelKey: "widgetMarketMovers",
    implemented: true,
    isChart: false,
  },
  {
    type: "market-breadth",
    category: "market",
    labelKey: "widgetMarketBreadth",
    implemented: true,
    isChart: false,
  },
  {
    type: "heatmap",
    category: "market",
    labelKey: "widgetHeatmap",
    implemented: true,
    isChart: false,
  },
  {
    type: "market-indices",
    category: "market",
    labelKey: "widgetMarketIndices",
    implemented: true,
    isChart: false,
  },
  {
    type: "hot-sectors",
    category: "market",
    labelKey: "widgetHotSectors",
    implemented: true,
    isChart: false,
  },
  {
    type: "sector-list",
    category: "market",
    labelKey: "widgetSectorList",
    implemented: true,
    isChart: false,
  },
  /* —— 通用（对照富途工具箱） —— */
  {
    type: "watchlist",
    category: "general",
    labelKey: "widgetWatchlist",
    implemented: true,
    isChart: false,
  },
  {
    type: "screener",
    category: "general",
    labelKey: "widgetScreener",
    implemented: true,
    isChart: false,
  },
  {
    type: "clock",
    category: "general",
    labelKey: "widgetClock",
    implemented: true,
    isChart: false,
  },
  {
    type: "news",
    category: "news",
    labelKey: "widgetNews",
    implemented: true,
    isChart: false,
  },
  /* —— 交易（对照富途工具箱） —— */
  {
    type: "orders-today",
    category: "trade",
    labelKey: "widgetOrdersToday",
    implemented: true,
    isChart: false,
  },
  {
    type: "orders-history",
    category: "trade",
    labelKey: "widgetOrdersHistory",
    implemented: true,
    isChart: false,
  },
  {
    type: "positions",
    category: "trade",
    labelKey: "widgetPositions",
    implemented: true,
    isChart: false,
  },
  {
    type: "trade-ticket",
    category: "trade",
    labelKey: "widgetTradeTicket",
    implemented: true,
    isChart: false,
  },
  {
    type: "table-order",
    category: "trade",
    labelKey: "widgetTableOrder",
    implemented: true,
    isChart: false,
  },
  {
    type: "basket-trade",
    category: "trade",
    labelKey: "widgetBasketTrade",
    implemented: false,
    isChart: false,
  },
  {
    type: "fills-today",
    category: "trade",
    labelKey: "widgetFillsToday",
    implemented: true,
    isChart: false,
  },
  {
    type: "market-depth",
    category: "trade",
    labelKey: "widgetMarketDepth",
    implemented: true,
    isChart: false,
  },
  {
    type: "grid-trade",
    category: "trade",
    labelKey: "widgetGridTrade",
    implemented: false,
    isChart: false,
  },
  /* —— 资产 —— */
  {
    type: "account",
    category: "assets",
    labelKey: "widgetAccount",
    implemented: true,
    isChart: false,
  },
  {
    type: "asset-analysis",
    category: "assets",
    labelKey: "widgetAssetAnalysis",
    implemented: true,
    isChart: false,
  },
];

export const DESK_CATEGORIES: Array<{
  id: DeskWidgetCategory;
  labelKey: string;
}> = [
  { id: "symbol", labelKey: "catSymbol" },
  { id: "market", labelKey: "catMarket" },
  { id: "general", labelKey: "catGeneral" },
  { id: "trade", labelKey: "catTrade" },
  { id: "assets", labelKey: "catAssets" },
  { id: "news", labelKey: "catNews" },
];

export function catalogEntry(
  type: DeskWidgetType,
): DeskWidgetCatalogEntry | undefined {
  return DESK_WIDGET_CATALOG.find((e) => e.type === type);
}
