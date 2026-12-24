"use client";

import dynamic from "next/dynamic";
import { DeskWidgetChunkFallback } from "@/components/desk/widgets/desk-widget-chunk-fallback";

const loading = () => <DeskWidgetChunkFallback />;

/** Lazy desk bodies — keep host free of eager market/trade/chart graphs. */
export const LazyDeskChartWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-chart-widget").then((m) => ({
      default: m.DeskChartWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskQuoteWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-quote-widget").then((m) => ({
      default: m.DeskQuoteWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskDepthWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-depth-widget").then((m) => ({
      default: m.DeskDepthWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskFundsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-funds-widget").then((m) => ({
      default: m.DeskFundsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskOptionsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-options-widget").then((m) => ({
      default: m.DeskOptionsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskFundamentalsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-fundamentals-widget").then((m) => ({
      default: m.DeskFundamentalsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskNewsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-news-widget").then((m) => ({
      default: m.DeskNewsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskWatchlistWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-watchlist-widget").then((m) => ({
      default: m.DeskWatchlistWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskScreenerWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-screener-widget").then((m) => ({
      default: m.DeskScreenerWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskClockWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-clock-widget").then((m) => ({
      default: m.DeskClockWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskConstituentsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-constituents-widget").then((m) => ({
      default: m.DeskConstituentsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskQuoteListWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-quote-list-widget").then((m) => ({
      default: m.DeskQuoteListWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskMarketMoversWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-market-movers-widget").then((m) => ({
      default: m.DeskMarketMoversWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskMarketBreadthWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-market-breadth-widget").then((m) => ({
      default: m.DeskMarketBreadthWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskHeatmapWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-heatmap-widget").then((m) => ({
      default: m.DeskHeatmapWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskMarketIndicesWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-market-indices-widget").then((m) => ({
      default: m.DeskMarketIndicesWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskHotSectorsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-hot-sectors-widget").then((m) => ({
      default: m.DeskHotSectorsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskSectorListWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-sector-list-widget").then((m) => ({
      default: m.DeskSectorListWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskPositionsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-positions-widget").then((m) => ({
      default: m.DeskPositionsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskAccountAssetsWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-account-assets-widget").then((m) => ({
      default: m.DeskAccountAssetsWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskAssetAnalysisWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-asset-analysis-widget").then((m) => ({
      default: m.DeskAssetAnalysisWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskOrdersWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-orders-widget").then((m) => ({
      default: m.DeskOrdersWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskTradeTicketWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-trade-ticket-widget").then((m) => ({
      default: m.DeskTradeTicketWidget,
    })),
  { ssr: false, loading },
);

export const LazyDeskTableOrderWidget = dynamic(
  () =>
    import("@/components/desk/widgets/desk-table-order-widget").then((m) => ({
      default: m.DeskTableOrderWidget,
    })),
  { ssr: false, loading },
);
