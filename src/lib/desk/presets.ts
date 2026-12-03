import type { AssetType, CandleResolution } from "@/lib/types";
import { deskId } from "@/lib/desk/id";
import type {
  DeskGridItem,
  DeskLayout,
  DeskPresetId,
  DeskWidget,
} from "@/lib/desk/types";

type SeedSymbol = { symbol: string; assetType: AssetType };

const DEFAULT_SEED: SeedSymbol = { symbol: "AAPL", assetType: "stock" };

const MULTI_SEEDS: SeedSymbol[] = [
  { symbol: "AAPL", assetType: "stock" },
  { symbol: "MSFT", assetType: "stock" },
  { symbol: "NVDA", assetType: "stock" },
  { symbol: "TSLA", assetType: "stock" },
];

const PERIODS: CandleResolution[] = ["5", "1", "D", "W"];

export const DESK_PRESET_META: Array<{
  id: DeskPresetId;
  nameKey: string;
  descKey: string;
}> = [
  { id: "blank", nameKey: "presetBlank", descKey: "presetBlankDesc" },
  {
    id: "securities",
    nameKey: "presetSecurities",
    descKey: "presetSecuritiesDesc",
  },
  {
    id: "multi-symbol",
    nameKey: "presetMultiSymbol",
    descKey: "presetMultiSymbolDesc",
  },
  {
    id: "multi-period",
    nameKey: "presetMultiPeriod",
    descKey: "presetMultiPeriodDesc",
  },
];

function pack(
  name: string,
  widgets: DeskWidget[],
  grid: DeskGridItem[],
): DeskLayout {
  return { id: deskId("layout"), name, widgets, grid };
}

export function createDeskPreset(
  presetId: DeskPresetId,
  name: string,
  seed: SeedSymbol = DEFAULT_SEED,
): DeskLayout {
  switch (presetId) {
    case "blank":
      return pack(name, [], []);
    case "securities": {
      const chartId = deskId("w");
      const quoteId = deskId("w");
      return pack(
        name,
        [
          {
            id: chartId,
            type: "chart",
            symbol: seed.symbol,
            assetType: seed.assetType,
            resolution: "D",
          },
          {
            id: quoteId,
            type: "quote",
            symbol: seed.symbol,
            assetType: seed.assetType,
          },
        ],
        [
          { i: chartId, x: 0, y: 0, w: 8, h: 14, minW: 4, minH: 8 },
          { i: quoteId, x: 8, y: 0, w: 4, h: 14, minW: 3, minH: 6 },
        ],
      );
    }
    case "multi-symbol": {
      const widgets: DeskWidget[] = [];
      const grid: DeskGridItem[] = [];
      MULTI_SEEDS.forEach((s, index) => {
        const id = deskId("w");
        widgets.push({
          id,
          type: "chart",
          symbol: s.symbol,
          assetType: s.assetType,
          resolution: "D",
        });
        const col = (index % 2) * 6;
        const row = Math.floor(index / 2) * 10;
        grid.push({ i: id, x: col, y: row, w: 6, h: 10, minW: 3, minH: 6 });
      });
      return pack(name, widgets, grid);
    }
    case "multi-period": {
      const widgets: DeskWidget[] = [];
      const grid: DeskGridItem[] = [];
      PERIODS.forEach((resolution, index) => {
        const id = deskId("w");
        widgets.push({
          id,
          type: "chart",
          symbol: seed.symbol,
          assetType: seed.assetType,
          resolution,
        });
        const col = (index % 2) * 6;
        const row = Math.floor(index / 2) * 10;
        grid.push({ i: id, x: col, y: row, w: 6, h: 10, minW: 3, minH: 6 });
      });
      return pack(name, widgets, grid);
    }
    default:
      return pack(name, [], []);
  }
}

export function defaultWidgetSize(type: DeskWidget["type"]): {
  w: number;
  h: number;
  minW: number;
  minH: number;
} {
  if (type === "chart") return { w: 6, h: 10, minW: 4, minH: 8 };
  if (type === "quote") return { w: 4, h: 10, minW: 3, minH: 6 };
  if (type === "account") return { w: 4, h: 10, minW: 3, minH: 6 };
  if (type === "asset-analysis") return { w: 6, h: 12, minW: 4, minH: 8 };
  if (type === "trade-ticket") return { w: 4, h: 14, minW: 3, minH: 10 };
  if (
    type === "orders-today" ||
    type === "orders-history" ||
    type === "fills-today"
  ) {
    return { w: 6, h: 10, minW: 4, minH: 6 };
  }
  if (type === "market-depth") return { w: 4, h: 10, minW: 3, minH: 6 };
  if (type === "heatmap") return { w: 6, h: 12, minW: 4, minH: 8 };
  if (
    type === "constituents" ||
    type === "quote-list" ||
    type === "market-movers" ||
    type === "sector-list"
  ) {
    return { w: 6, h: 12, minW: 4, minH: 8 };
  }
  if (
    type === "market-breadth" ||
    type === "hot-sectors" ||
    type === "market-indices"
  ) {
    return { w: 4, h: 10, minW: 3, minH: 6 };
  }
  if (type === "screener") return { w: 6, h: 12, minW: 4, minH: 8 };
  if (type === "clock") return { w: 4, h: 8, minW: 3, minH: 5 };
  return { w: 4, h: 8, minW: 2, minH: 4 };
}

/** Place a new widget at the first free row (bottom of current grid). */
export function nextGridSlot(
  grid: DeskGridItem[],
  size: { w: number; h: number; minW: number; minH: number },
  id: string,
  cols = 12,
): DeskGridItem {
  const maxY = grid.reduce((acc, g) => Math.max(acc, g.y + g.h), 0);
  const w = Math.min(size.w, cols);
  return {
    i: id,
    x: 0,
    y: maxY,
    w,
    h: size.h,
    minW: size.minW,
    minH: size.minH,
  };
}
