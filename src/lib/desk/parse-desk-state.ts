import { ASSET_TYPES, type AssetType, type CandleResolution } from "@/lib/types";
import {
  DESK_CHART_WIDGET_CAP,
  DESK_LAYOUT_CAP,
  DESK_WIDGET_CAP,
} from "@/lib/desk/limits";
import type {
  DeskGridItem,
  DeskLayout,
  DeskPersistedState,
  DeskWidget,
  DeskWidgetType,
} from "@/lib/desk/types";

const WIDGET_TYPES: ReadonlySet<string> = new Set([
  "chart",
  "quote",
  "timesales",
  "orderbook",
  "options",
  "fundamentals",
  "funds",
  "news",
  "watchlist",
  "screener",
  "clock",
  "constituents",
  "quote-list",
  "market-movers",
  "market-breadth",
  "heatmap",
  "market-indices",
  "hot-sectors",
  "sector-list",
  "positions",
  "account",
  "asset-analysis",
  "orders-today",
  "orders-history",
  "fills-today",
  "trade-ticket",
  "table-order",
  "basket-trade",
  "grid-trade",
  "market-depth",
]);

const RESOLUTIONS: ReadonlySet<string> = new Set([
  "T",
  "1",
  "5",
  "D",
  "W",
  "M",
  "Q",
  "Y",
]);

function isAssetType(v: unknown): v is AssetType {
  return typeof v === "string" && (ASSET_TYPES as readonly string[]).includes(v);
}

function isWidgetType(v: unknown): v is DeskWidgetType {
  return typeof v === "string" && WIDGET_TYPES.has(v);
}

function parseGridItem(raw: unknown): DeskGridItem | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.i !== "string" || !o.i) return null;
  const x = Number(o.x);
  const y = Number(o.y);
  const w = Number(o.w);
  const h = Number(o.h);
  if (![x, y, w, h].every((n) => Number.isFinite(n))) return null;
  const item: DeskGridItem = {
    i: o.i,
    x: Math.max(0, Math.floor(x)),
    y: Math.max(0, Math.floor(y)),
    w: Math.max(1, Math.floor(w)),
    h: Math.max(1, Math.floor(h)),
  };
  if (typeof o.minW === "number" && Number.isFinite(o.minW)) {
    item.minW = Math.max(1, Math.floor(o.minW));
  }
  if (typeof o.minH === "number" && Number.isFinite(o.minH)) {
    item.minH = Math.max(1, Math.floor(o.minH));
  }
  return item;
}

function parseWidget(raw: unknown): DeskWidget | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (!isWidgetType(o.type)) return null;
  const widget: DeskWidget = { id: o.id, type: o.type };
  if (typeof o.symbol === "string" && o.symbol.trim()) {
    widget.symbol = o.symbol.trim().toUpperCase();
  }
  if (isAssetType(o.assetType)) widget.assetType = o.assetType;
  if (typeof o.resolution === "string" && RESOLUTIONS.has(o.resolution)) {
    widget.resolution = o.resolution as CandleResolution;
  }
  return widget;
}

function parseLayout(raw: unknown): DeskLayout | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.name !== "string") return null;
  const widgetsRaw = Array.isArray(o.widgets) ? o.widgets : [];
  const gridRaw = Array.isArray(o.grid) ? o.grid : [];
  const widgets = widgetsRaw
    .map(parseWidget)
    .filter((w): w is DeskWidget => Boolean(w))
    .slice(0, DESK_WIDGET_CAP);
  const chartIds = new Set(
    widgets.filter((w) => w.type === "chart").map((w) => w.id),
  );
  // Drop excess charts beyond cap (keep first N).
  let chartCount = 0;
  const cappedWidgets = widgets.filter((w) => {
    if (w.type !== "chart") return true;
    chartCount += 1;
    return chartCount <= DESK_CHART_WIDGET_CAP;
  });
  const keep = new Set(cappedWidgets.map((w) => w.id));
  const grid = gridRaw
    .map(parseGridItem)
    .filter((g): g is DeskGridItem => Boolean(g) && keep.has(g!.i));
  void chartIds;
  return {
    id: o.id,
    name: o.name.trim().slice(0, 48) || "Layout",
    widgets: cappedWidgets,
    grid,
  };
}

export function emptyDeskState(): DeskPersistedState {
  return { v: 1, layouts: [], activeLayoutId: null };
}

/** Parse unknown JSON into desk state; corrupt → empty. */
export function parseDeskState(raw: unknown): DeskPersistedState {
  if (!raw || typeof raw !== "object") return emptyDeskState();
  const o = raw as Record<string, unknown>;
  const layoutsRaw = Array.isArray(o.layouts) ? o.layouts : [];
  const layouts = layoutsRaw
    .map(parseLayout)
    .filter((l): l is DeskLayout => Boolean(l))
    .slice(0, DESK_LAYOUT_CAP);
  let activeLayoutId: string | null =
    typeof o.activeLayoutId === "string" ? o.activeLayoutId : null;
  if (activeLayoutId && !layouts.some((l) => l.id === activeLayoutId)) {
    activeLayoutId = layouts[0]?.id ?? null;
  }
  if (!activeLayoutId && layouts[0]) activeLayoutId = layouts[0].id;
  return { v: 1, layouts, activeLayoutId };
}

export function countCharts(layout: DeskLayout): number {
  return layout.widgets.filter((w) => w.type === "chart").length;
}
