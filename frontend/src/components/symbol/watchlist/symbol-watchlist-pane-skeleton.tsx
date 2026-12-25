"use client";

import { Skel } from "@/components/ui/panel-skeleton";

type Props = {
  /** Accessible label (e.g. common.loading). */
  label?: string;
  /** Include head + column labels (dynamic-import / route fallback). */
  chrome?: boolean;
  /**
   * Fill a sized parent instead of locking watchlist width
   * (route fallback already sets the aside width).
   */
  fillParent?: boolean;
  rows?: number;
  className?: string;
};

/**
 * Watchlist-shaped skeleton — name/code · price · chgAmt · change%.
 * Grid tracks come from `.aw-watchlist-row` (container query hides chgAmt when narrow).
 * Do not reuse RailPanelSkeleton here (that layout is for the right rail).
 */
export function SymbolWatchlistPaneSkeleton({
  label,
  chrome = false,
  fillParent = false,
  rows = 10,
  className = "",
}: Props) {
  const list = (
    <div className="min-h-0 flex-1 overflow-hidden">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="aw-watchlist-row box-border grid h-11 items-center border-b border-[var(--aw-hairline,var(--border))]"
        >
          <div className="min-w-0 space-y-1.5">
            <Skel className="h-3 w-[72%]" />
            <Skel className="h-2.5 w-[48%]" />
          </div>
          <div className="flex justify-end">
            <Skel className="h-3 w-12" />
          </div>
          <div className="flex justify-end">
            <Skel className="h-3 w-10" />
          </div>
          <div className="aw-watchlist-chg-amt flex justify-end">
            <Skel className="h-3 w-10" />
          </div>
        </div>
      ))}
    </div>
  );

  if (!chrome) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`min-h-0 flex-1 overflow-hidden ${className}`}
      >
        {list}
        {label ? <span className="sr-only">{label}</span> : null}
      </div>
    );
  }

  return (
    <aside
      role="status"
      aria-busy="true"
      aria-label={label}
      className={
        fillParent
          ? `flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--aw-canvas,var(--surface))] ${className}`
          : `aw-watchlist-pane flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-[var(--aw-hairline,var(--border))] bg-[var(--aw-canvas,var(--surface))] ${className}`
      }
      style={
        fillParent
          ? undefined
          : {
              width: "var(--aw-watchlist-width, 260px)",
              flex: "0 0 var(--aw-watchlist-width, 260px)",
            }
      }
    >
      <div className="aw-watchlist-head shrink-0 border-b border-[var(--aw-hairline,var(--border))]">
        <div className="aw-watchlist-head-main">
          {/* Match plain title — avoid chip-shaped skeleton. */}
          <Skel className="h-3 w-8" />
          <div className="flex items-center gap-0.5">
            <Skel className="h-5 w-5 rounded-sm" />
            <Skel className="h-5 w-5 rounded-sm" />
          </div>
        </div>
        <div className="aw-watchlist-head-actions">
          <Skel className="h-4 w-4 rounded-sm" />
          <Skel className="h-4 w-4 rounded-sm" />
        </div>
      </div>
      <div
        className="aw-watchlist-cols box-border grid shrink-0 items-center border-b border-[var(--aw-hairline,var(--border))]"
        aria-hidden
      >
        <Skel className="h-3 w-14" />
        <div className="flex justify-end">
          <Skel className="h-3 w-10" />
        </div>
        <div className="flex justify-end">
          <Skel className="h-3 w-10" />
        </div>
        <div className="aw-watchlist-chg-amt flex justify-end">
          <Skel className="h-3 w-10" />
        </div>
      </div>
      {list}
      {label ? <span className="sr-only">{label}</span> : null}
    </aside>
  );
}
