"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { useStackBottomResize } from "@/components/symbol/hooks/use-stack-bottom-resize";
import { InlineLoading } from "@/components/ui/panel-skeleton";

function SideScriptDockLoading() {
  const t = useTranslations("common");
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center">
      <InlineLoading label={t("loading")} />
    </div>
  );
}

const ChartCustomIndicatorEditorDock = dynamic(
  () =>
    import(
      "@/components/charts/indicators/chart-custom-indicator-editor-dock"
    ).then((m) => ({
      default: m.ChartCustomIndicatorEditorDock,
    })),
  { ssr: false, loading: () => <SideScriptDockLoading /> },
);

type Props = {
  flags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
};

/**
 * Left-right layout: script editor only under the chart.
 * No news/trade/AI bottom tabs — mirrors SymbolSideTradeDeskStrip.
 */
export function SymbolSideScriptDockStrip({ flags, onFlagToggle }: Props) {
  const t = useTranslations("symbolLayout");
  const bottom = useStackBottomResize();

  useEffect(() => {
    // useStackBottomResize hydrates collapsed from localStorage in its own
    // effect; run after that so a prior stack-collapse does not hide us.
    const id = window.setTimeout(() => {
      bottom.resetHeight();
    }, 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open expanded once on mount
  }, []);

  return (
    <div
      className="aw-stack-bottom flex shrink-0 flex-col overflow-hidden bg-[var(--aw-canvas)]"
      style={{ height: bottom.height }}
      data-resizing={bottom.dragging ? "true" : undefined}
      data-collapsed={bottom.collapsed ? "true" : undefined}
    >
      <button
        type="button"
        className="aw-stack-bottom-resizer"
        aria-label={t("resizeBottom")}
        data-dragging={bottom.dragging ? "true" : undefined}
        onPointerDown={bottom.onResizeStart}
      />

      <div
        className="aw-stack-tablist flex shrink-0 items-stretch border-b border-[var(--aw-hairline,var(--border))]"
        role="tablist"
        aria-label={t("tabScript")}
      >
        <div className="flex min-w-0 flex-1 items-stretch">
          <button
            type="button"
            role="tab"
            aria-selected
            data-active="true"
            className="aw-tab aw-stack-tab shrink-0"
            onClick={() => {
              if (bottom.collapsed) bottom.expand();
            }}
          >
            {t("tabScript")}
          </button>
        </div>
        <button
          type="button"
          className="aw-stack-collapse-btn"
          aria-expanded={!bottom.collapsed}
          aria-label={
            bottom.collapsed ? t("expandBottom") : t("collapseBottom")
          }
          title={bottom.collapsed ? t("expandBottom") : t("collapseBottom")}
          onClick={bottom.toggleCollapsed}
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden
          >
            {bottom.collapsed ? (
              <path
                d="M6 14.5L12 8.5l6 6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M6 9.5L12 15.5l6-6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </button>
      </div>

      {!bottom.collapsed ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ChartCustomIndicatorEditorDock
            layout="pane"
            flags={flags}
            onFlagToggle={onFlagToggle}
          />
        </div>
      ) : null}
    </div>
  );
}
