"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { DrawingTool } from "@/components/charts/drawing/chart-drawing-icons";
import { prefetchCandleChartDrawingTools } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { NavIconTooltip } from "@/components/ui/nav-icon-tooltip";

/** Enabled indicator ids → on/off. Catalog is the id source of truth. */
export type IndicatorFlags = Record<string, boolean>;

const INDICATOR_KEYS = [
  ["ma", "MA", "indicatorNameMa"],
  ["ema", "EMA", "indicatorNameEma"],
  ["boll", "BOLL", "indicatorNameBoll"],
  ["rsi", "RSI", "indicatorNameRsi"],
  ["macd", "MACD", "indicatorNameMacd"],
] as const;

const CandleChartDrawingTools = dynamic(
  () =>
    prefetchCandleChartDrawingTools().then((m) => ({
      default: m.CandleChartDrawingTools,
    })),
  { ssr: false },
);

type Props = {
  drawingTool: DrawingTool;
  onStartDrawing: (tool: DrawingTool) => void;
  onClearDrawings: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  flags: IndicatorFlags;
  onFlagToggle?: (key: string) => void;
  /** When false, hide floating MA/MACD pills (parent toolbar owns them). */
  showFloatingIndicators?: boolean;
  indicatorsLabel?: string;
  loadingMore?: boolean;
  /** When false, hide floating fullscreen (parent toolbar owns it). */
  showFloatingChrome?: boolean;
  /** When false, hide left drawing strip (multi-chart / read-only). */
  showDrawingTools?: boolean;
  magnet: boolean;
  continuous: boolean;
  onMagnetChange: (next: boolean) => void;
  onContinuousChange: (next: boolean) => void;
};

/** Drawing strip, indicator pills, fullscreen — responsive for small screens. */
export function CandleChartOverlays({
  drawingTool,
  onStartDrawing,
  onClearDrawings,
  fullscreen,
  onToggleFullscreen,
  flags,
  onFlagToggle,
  showFloatingIndicators = true,
  indicatorsLabel,
  loadingMore,
  showFloatingChrome = true,
  showDrawingTools = true,
  magnet,
  continuous,
  onMagnetChange,
  onContinuousChange,
}: Props) {
  const t = useTranslations("symbol");

  return (
    <>
      {showDrawingTools ? (
        /* Period toolbar lives outside the chart shell — strip starts at canvas top. */
        <CandleChartDrawingTools
          drawingTool={drawingTool}
          onStartDrawing={onStartDrawing}
          onClearDrawings={onClearDrawings}
          magnet={magnet}
          continuous={continuous}
          onMagnetChange={onMagnetChange}
          onContinuousChange={onContinuousChange}
        />
      ) : null}

      {showFloatingChrome ? (
        <div className="pointer-events-none absolute right-2 top-0 z-10 p-2 sm:p-2.5">
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}
            title={fullscreen ? t("exitFullscreen") : t("fullscreen")}
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)]/80 bg-[var(--panel)]/90 text-[var(--muted)] shadow-sm backdrop-blur-sm hover:text-[var(--foreground)]"
          >
            {fullscreen ? (
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            )}
          </button>
        </div>
      ) : null}

      {showFloatingIndicators && onFlagToggle ? (
        <div className="pointer-events-none absolute bottom-28 left-12 z-10 hidden sm:bottom-32 sm:left-14 md:block lg:bottom-36">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-[var(--border)]/80 bg-[var(--panel)]/90 px-1.5 py-1 text-[11px] shadow-sm backdrop-blur-sm sm:text-xs">
            {indicatorsLabel ? (
              <span className="px-1 text-[var(--muted)]">{indicatorsLabel}</span>
            ) : null}
            {INDICATOR_KEYS.map(([key, label, nameKey]) => (
              <NavIconTooltip key={key} label={t(nameKey)} side="bottom">
                <button
                  type="button"
                  onClick={() => onFlagToggle(key)}
                  aria-label={t(nameKey)}
                  title={t(nameKey)}
                  aria-pressed={flags[key]}
                  className={`rounded-md border px-2 py-0.5 ${
                    flags[key]
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                      : "border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {label}
                </button>
              </NavIconTooltip>
            ))}
          </div>
        </div>
      ) : null}

      {loadingMore ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-md bg-[var(--panel)]/90 px-2 py-1 text-xs text-[var(--muted)] shadow md:left-14">
          …
        </div>
      ) : null}
    </>
  );
}

export { INDICATOR_KEYS };
