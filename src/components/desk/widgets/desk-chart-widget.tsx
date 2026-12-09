"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { DeskGhostChip } from "@/components/desk/desk-chrome";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import { ChartLoadingOverlay } from "@/components/ui/panel-skeleton";
import { useSymbolCandlesQuery } from "@/hooks/query/use-symbol-candles-query";
import type { AssetType, CandleResolution } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

const CandleChart = dynamic(
  () =>
    import("@/components/charts/candle-chart").then((m) => m.CandleChart),
  {
    ssr: false,
    loading: () => <ChartLoadingOverlay label="…" />,
  },
);

const LIGHT_FLAGS: IndicatorFlags = {
  ma: true,
  ema: false,
  boll: false,
  rsi: false,
  macd: false,
  kdj: false,
  sar: false,
};

const RES_OPTIONS: CandleResolution[] = ["T", "1", "5", "D", "W", "M"];

type Props = {
  widget: DeskWidget;
  layoutBusy: boolean;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
  onChangeResolution: (resolution: CandleResolution) => void;
};

export function DeskChartWidget({
  widget,
  layoutBusy,
  onChangeSymbol,
  onChangeResolution,
}: Props) {
  const t = useTranslations("desk");
  const tSymbol = useTranslations("symbol");
  const resolution = widget.resolution ?? "D";

  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <ChartBody
          symbol={symbol}
          assetType={assetType}
          resolution={resolution}
          layoutBusy={layoutBusy}
          layoutBusyLabel={t("layoutBusy")}
          loadingLabel={t("loading")}
          emptyLabel={tSymbol("chartEmpty")}
          openPicker={openPicker}
          onChangeResolution={onChangeResolution}
        />
      )}
    </DeskSymbolBinder>
  );
}

function ChartBody({
  symbol,
  assetType,
  resolution,
  layoutBusy,
  layoutBusyLabel,
  loadingLabel,
  emptyLabel,
  openPicker,
  onChangeResolution,
}: {
  symbol: string;
  assetType: AssetType;
  resolution: CandleResolution;
  layoutBusy: boolean;
  layoutBusyLabel: string;
  loadingLabel: string;
  emptyLabel: string;
  openPicker: () => void;
  onChangeResolution: (resolution: CandleResolution) => void;
}) {
  const candles = useSymbolCandlesQuery(symbol, assetType, resolution);

  return (
    <DeskBoundBody
      openPicker={openPicker}
      toolbar={RES_OPTIONS.map((r) => (
        <DeskGhostChip
          key={r}
          active={resolution === r}
          onClick={() => onChangeResolution(r)}
        >
          {r}
        </DeskGhostChip>
      ))}
    >
      {layoutBusy ? (
        <div className="flex h-full items-center justify-center text-[11px] text-[var(--muted)]">
          {layoutBusyLabel}
        </div>
      ) : candles.loadingChart ? (
        <ChartLoadingOverlay label={loadingLabel} />
      ) : !candles.bars.length ? (
        <div className="flex h-full items-center justify-center px-3 text-center text-[12px] text-[var(--muted)]">
          {emptyLabel}
        </div>
      ) : (
        <CandleChart
          bars={candles.bars}
          flags={LIGHT_FLAGS}
          showFloatingIndicators={false}
          showFloatingChrome={false}
          showDrawingTools={false}
          fillParent
          resetKey={`${assetType}:${symbol}:${resolution}`}
          resolution={resolution}
          symbol={symbol}
          assetType={assetType}
          onLoadMore={candles.loadMoreCandles}
          loadingMore={candles.loadingMoreCandles}
          hasMore={candles.hasMoreCandles}
        />
      )}
    </DeskBoundBody>
  );
}
