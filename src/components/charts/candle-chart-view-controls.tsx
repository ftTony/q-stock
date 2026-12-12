"use client";

import { useTranslations } from "next-intl";
import { NavIconTooltip } from "@/components/ui/nav-icon-tooltip";

type Props = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onScrollLeft: () => void;
  onScrollRight: () => void;
  onResetView: () => void;
};

const buttonClass =
  "flex h-6 w-7 items-center justify-center text-[var(--muted)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--brand)]";

const dividerClass =
  "mx-0.5 h-4 w-px shrink-0 bg-[var(--aw-hairline,var(--border))]";

/** Floating zoom / pan / reset strip over the lower half of the chart plot. */
export function CandleChartViewControls({
  onZoomIn,
  onZoomOut,
  onScrollLeft,
  onScrollRight,
  onResetView,
}: Props) {
  const t = useTranslations("symbol");

  return (
    <div className="pointer-events-none absolute left-1/2 top-[90%] z-10 -translate-x-1/2 -translate-y-1/2">
      <div
        role="group"
        aria-label={t("chartViewControls")}
        className="pointer-events-auto flex items-center rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]/95 p-[3px] shadow-sm backdrop-blur-sm"
      >
        <NavIconTooltip label={t("chartZoomOut")} side="top">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label={t("chartZoomOut")}
            className={buttonClass}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M5 12h14" />
            </svg>
          </button>
        </NavIconTooltip>
        <NavIconTooltip label={t("chartZoomIn")} side="top">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label={t("chartZoomIn")}
            className={buttonClass}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </NavIconTooltip>
        <span aria-hidden className={dividerClass} />
        <NavIconTooltip label={t("chartScrollLeft")} side="top">
          <button
            type="button"
            onClick={onScrollLeft}
            aria-label={t("chartScrollLeft")}
            className={buttonClass}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </NavIconTooltip>
        <NavIconTooltip label={t("chartScrollRight")} side="top">
          <button
            type="button"
            onClick={onScrollRight}
            aria-label={t("chartScrollRight")}
            className={buttonClass}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </NavIconTooltip>
        <span aria-hidden className={dividerClass} />
        <NavIconTooltip label={t("chartResetView")} side="top">
          <button
            type="button"
            onClick={onResetView}
            aria-label={t("chartResetView")}
            className={buttonClass}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
        </NavIconTooltip>
      </div>
    </div>
  );
}
