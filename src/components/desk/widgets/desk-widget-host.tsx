"use client";

import { useTranslations } from "next-intl";
import { DeskWidgetFrame } from "@/components/desk/desk-widget-frame";
import { DeskSoonWidget } from "@/components/desk/widgets/desk-soon-widget";
import {
  LazyDeskAccountAssetsWidget,
  LazyDeskAssetAnalysisWidget,
  LazyDeskChartWidget,
  LazyDeskClockWidget,
  LazyDeskConstituentsWidget,
  LazyDeskDepthWidget,
  LazyDeskFundamentalsWidget,
  LazyDeskFundsWidget,
  LazyDeskHeatmapWidget,
  LazyDeskHotSectorsWidget,
  LazyDeskMarketBreadthWidget,
  LazyDeskMarketIndicesWidget,
  LazyDeskMarketMoversWidget,
  LazyDeskNewsWidget,
  LazyDeskOptionsWidget,
  LazyDeskOrdersWidget,
  LazyDeskPositionsWidget,
  LazyDeskQuoteListWidget,
  LazyDeskQuoteWidget,
  LazyDeskScreenerWidget,
  LazyDeskSectorListWidget,
  LazyDeskTableOrderWidget,
  LazyDeskTradeTicketWidget,
  LazyDeskWatchlistWidget,
} from "@/components/desk/widgets/desk-widget-lazy";
import { catalogEntry } from "@/lib/desk/widget-registry";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType, CandleResolution } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = {
  widget: DeskWidget;
  dragging: boolean;
};

const NO_SUBTITLE = new Set([
  "watchlist",
  "screener",
  "clock",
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
  "table-order",
  "basket-trade",
  "grid-trade",
]);

export function DeskWidgetHost({ widget, dragging }: Props) {
  const t = useTranslations("desk");
  const layoutBusy = useDeskWorkspaceStore((s) => s.layoutBusy);
  const removeWidget = useDeskWorkspaceStore((s) => s.removeWidget);
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const entry = catalogEntry(widget.type);
  const title = entry ? t(entry.labelKey) : widget.type;
  const subtitle = widget.symbol
    ? `${widget.symbol}${widget.resolution ? ` · ${widget.resolution}` : ""}`
    : undefined;

  const onChangeSymbol = (symbol: string, assetType: AssetType) => {
    updateWidget(widget.id, { symbol, assetType });
  };
  const onChangeResolution = (resolution: CandleResolution) => {
    updateWidget(widget.id, { resolution });
  };

  let body: React.ReactNode = null;
  switch (widget.type) {
    case "chart":
      body = (
        <LazyDeskChartWidget
          widget={widget}
          layoutBusy={layoutBusy}
          onChangeSymbol={onChangeSymbol}
          onChangeResolution={onChangeResolution}
        />
      );
      break;
    case "quote":
      body = (
        <LazyDeskQuoteWidget widget={widget} onChangeSymbol={onChangeSymbol} />
      );
      break;
    case "orderbook":
    case "market-depth":
      body = (
        <LazyDeskDepthWidget
          widget={widget}
          mode="book"
          onChangeSymbol={onChangeSymbol}
        />
      );
      break;
    case "timesales":
      body = (
        <LazyDeskDepthWidget
          widget={widget}
          mode="ticks"
          onChangeSymbol={onChangeSymbol}
        />
      );
      break;
    case "funds":
      body = (
        <LazyDeskFundsWidget widget={widget} onChangeSymbol={onChangeSymbol} />
      );
      break;
    case "options":
      body = (
        <LazyDeskOptionsWidget
          widget={widget}
          onChangeSymbol={onChangeSymbol}
        />
      );
      break;
    case "fundamentals":
      body = (
        <LazyDeskFundamentalsWidget
          widget={widget}
          onChangeSymbol={onChangeSymbol}
        />
      );
      break;
    case "news":
      body = (
        <LazyDeskNewsWidget widget={widget} onChangeSymbol={onChangeSymbol} />
      );
      break;
    case "watchlist":
      body = <LazyDeskWatchlistWidget widget={widget} />;
      break;
    case "screener":
      body = <LazyDeskScreenerWidget widget={widget} />;
      break;
    case "clock":
      body = <LazyDeskClockWidget widget={widget} />;
      break;
    case "constituents":
      body = (
        <LazyDeskConstituentsWidget
          widget={widget}
          onChangeSymbol={onChangeSymbol}
        />
      );
      break;
    case "quote-list":
      body = <LazyDeskQuoteListWidget widget={widget} />;
      break;
    case "market-movers":
      body = <LazyDeskMarketMoversWidget widget={widget} />;
      break;
    case "market-breadth":
      body = <LazyDeskMarketBreadthWidget widget={widget} />;
      break;
    case "heatmap":
      body = <LazyDeskHeatmapWidget widget={widget} />;
      break;
    case "market-indices":
      body = <LazyDeskMarketIndicesWidget widget={widget} />;
      break;
    case "hot-sectors":
      body = <LazyDeskHotSectorsWidget widget={widget} />;
      break;
    case "sector-list":
      body = <LazyDeskSectorListWidget widget={widget} />;
      break;
    case "positions":
      body = <LazyDeskPositionsWidget />;
      break;
    case "account":
      body = <LazyDeskAccountAssetsWidget />;
      break;
    case "asset-analysis":
      body = <LazyDeskAssetAnalysisWidget />;
      break;
    case "orders-today":
      body = <LazyDeskOrdersWidget mode="today" />;
      break;
    case "orders-history":
      body = <LazyDeskOrdersWidget mode="history" />;
      break;
    case "fills-today":
      body = <LazyDeskOrdersWidget mode="fills" />;
      break;
    case "trade-ticket":
      body = (
        <LazyDeskTradeTicketWidget
          widget={widget}
          onChangeSymbol={onChangeSymbol}
        />
      );
      break;
    case "table-order":
      body = <LazyDeskTableOrderWidget />;
      break;
    case "basket-trade":
    case "grid-trade":
      body = <DeskSoonWidget />;
      break;
    default:
      body = null;
  }

  return (
    <DeskWidgetFrame
      title={title}
      subtitle={NO_SUBTITLE.has(widget.type) ? undefined : subtitle}
      dragging={dragging}
      onClose={() => removeWidget(widget.id)}
    >
      {body}
    </DeskWidgetFrame>
  );
}
