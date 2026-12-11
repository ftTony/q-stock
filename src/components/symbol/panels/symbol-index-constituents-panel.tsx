"use client";

import { useMemo, useRef, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { PanelSkeleton } from "@/components/ui/panel-skeleton";
import { Spinner } from "@/components/ui/submit-button";
import type { AssetType } from "@/lib/types";
import { useConstituentsColumns } from "./constituents/constituents-columns";
import { HeaderCell } from "./constituents/constituents-header";
import type { Column, SortKey } from "./constituents/constituents-model";
import { useConstituentsData } from "./constituents/hooks/use-constituents-data";
import { useConstituentsLayout } from "./constituents/hooks/use-constituents-layout";
import { useConstituentsReorder } from "./constituents/hooks/use-constituents-reorder";
import { useConstituentsResize } from "./constituents/hooks/use-constituents-resize";
import { useConstituentsHorizontalScrollbar } from "./constituents/hooks/use-constituents-scrollbar";
import { useConstituentsVirtualList } from "./constituents/hooks/use-constituents-virtual-list";

export function SymbolIndexConstituentsPanel({
  symbol,
  assetType,
}: {
  symbol: string;
  assetType: AssetType;
}) {
  const t = useTranslations("symbol");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);

  const { order, widthOf, setLayout } = useConstituentsLayout();
  const {
    query,
    rows,
    total,
    sorted,
    sortKey,
    sortDir,
    toggleSortKey,
  } = useConstituentsData({ symbol, assetType });
  const baseColumns = useConstituentsColumns(assetType);

  const columns = useMemo(
    () =>
      order
        .map((id) => baseColumns.find((col) => col.id === id))
        .filter((col): col is Column => col != null),
    [order, baseColumns],
  );
  const totalWidth = useMemo(
    () => columns.reduce((sum, col) => sum + widthOf(col.id), 0),
    [columns, widthOf],
  );
  const stickyWidth = useMemo(
    () =>
      columns.length > 1
        ? widthOf(columns[0].id) + widthOf(columns[1].id)
        : 0,
    [columns, widthOf],
  );

  const { hThumbRef, hDragging, startHorizontalDrag, refresh } =
    useConstituentsHorizontalScrollbar({
      scrollRef,
      stickyWidth,
      refreshKey: order,
      columnCount: columns.length,
    });
  const { visibleRows, topPad, bottomPad, handleScroll, measureRowRef, resetToTop } =
    useConstituentsVirtualList({
      rows: sorted,
      scrollRef,
      onScroll: refresh,
      hasNextPage: query.hasNextPage,
      isFetchingNextPage: query.isFetchingNextPage,
      fetchNextPage: query.fetchNextPage,
    });
  const { resizingId, startResize, applyResizeHover } = useConstituentsResize({
    tableRef,
    widthOf,
    totalWidth,
    setLayout,
    refreshScrollbar: refresh,
  });
  const { startColDrag, justDraggedRef, ghostRef } = useConstituentsReorder({
    tableRef,
    setLayout,
    isResizing: resizingId != null,
  });

  const openSymbol = (symbol: string) => {
    // Dragging to copy a cell's value should not navigate.
    if (typeof window !== "undefined" && window.getSelection()?.toString()) {
      return;
    }
    router.push(`/symbol/${assetType}/${symbol}`);
  };

  const toggleSort = (key: SortKey) => {
    // A drag ends with a pointerup that can still emit a click on the header
    // button; ignore that stray click so dragging never changes the sort.
    if (justDraggedRef.current) return;
    // Sorting reorders the virtualized window; jump back to the top so the
    // user does not land in the middle of a freshly sorted list.
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    resetToTop();
    toggleSortKey(key);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-3 py-2 sm:px-4">
        <h3 className="text-[13px] font-semibold text-[var(--foreground)]">
          {t("constituentsTab")}
        </h3>
        <span className="text-[11px] tabular-nums text-[var(--muted)]">
          {t("constituentsLoaded", { loaded: rows.length, total })}
        </span>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="qt-scroll qt-scroll-hide-x absolute inset-0 overflow-auto"
        >
          {query.isPending ? (
            <div className="p-4">
              <PanelSkeleton rows={8} label={tCommon("loading")} />
            </div>
          ) : !rows.length ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 px-4 text-center text-[13px] text-[var(--muted)]">
              <p>{query.isError ? t("constituentsError") : t("constituentsEmpty")}</p>
              {query.isError || total > 0 ? (
                <button
                  type="button"
                  className="rounded-none border border-[var(--border)] px-2.5 py-1 text-[12px] text-[var(--foreground)] hover:bg-[var(--sidebar-hover)]"
                  onClick={() => void query.refetch()}
                >
                  {tCommon("retry")}
                </button>
              ) : null}
            </div>
          ) : (
            <table
              ref={tableRef}
              className="table-fixed border-separate border-spacing-0 text-[13px]"
              style={
                {
                  width: totalWidth,
                  ...Object.fromEntries(
                    columns.map((col) => [
                      `--cw-${col.id}`,
                      `${widthOf(col.id)}px`,
                    ]),
                  ),
                } as CSSProperties
              }
            >
              <colgroup>
                {columns.map((col) => (
                  <col key={col.id} style={{ width: `var(--cw-${col.id})` }} />
                ))}
              </colgroup>
              <thead>
                <tr className="text-left text-[11px] tracking-wide text-[var(--muted)]">
                  {columns.map((col, index) => (
                    <HeaderCell
                      key={col.id}
                      col={col}
                      index={index}
                      firstColId={columns[0]?.id ?? col.id}
                      sticky={index < 2}
                      active={col.key != null && col.key === sortKey}
                      sortDir={sortDir}
                      onToggleSort={toggleSort}
                      onStartResize={startResize}
                      onResizeHover={applyResizeHover}
                      onStartDrag={startColDrag}
                      hint={t("constituentsColumnHint")}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {topPad > 0 ? (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td
                      colSpan={columns.length}
                      style={{ height: topPad, padding: 0, border: 0 }}
                    />
                  </tr>
                ) : null}
                {visibleRows.map((row, index) => (
                  <tr
                    ref={index === 0 ? measureRowRef : undefined}
                    key={`${assetType}:${row.symbol}`}
                    onClick={() => openSymbol(row.symbol)}
                    className="group cursor-pointer"
                  >
                    {columns.map((col, colIndex) => (
                      <td
                        key={col.id}
                        data-resize-col={col.id}
                        className={`${colIndex < 2 ? "sticky z-10 bg-[var(--panel)]" : ""} whitespace-nowrap border-b border-[var(--border)]/70 px-2 py-2.5 tabular-nums ${
                          colIndex < 2
                            ? "group-hover:bg-[color-mix(in_srgb,var(--sidebar-hover)_50%,var(--panel))]"
                            : "group-hover:bg-[var(--sidebar-hover)]/50"
                        }`}
                        style={{
                          width: `var(--cw-${col.id})`,
                          left:
                            colIndex === 0
                              ? 0
                              : colIndex === 1
                                ? `var(--cw-${columns[0].id})`
                                : undefined,
                        }}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
                {bottomPad > 0 ? (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td
                      colSpan={columns.length}
                      style={{ height: bottomPad, padding: 0, border: 0 }}
                    />
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </div>
        <div
          className="absolute bottom-0 right-0 z-20 h-2.5 bg-[var(--panel)]"
          style={{ left: stickyWidth }}
        >
          <div
            ref={hThumbRef}
            onPointerDown={startHorizontalDrag}
            data-dragging={hDragging ? "true" : undefined}
            className="qt-h-thumb absolute left-0 top-0"
          />
        </div>
      </div>
      {/* Ghost label that follows the pointer while reordering columns. */}
      <div
        ref={ghostRef}
        className="qt-col-drag-ghost pointer-events-none fixed z-[100] hidden rounded border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[12px] font-medium text-[var(--foreground)] shadow-lg"
      />
      {!query.isPending && rows.length > 0 && (query.isFetchingNextPage || query.isFetchNextPageError) ? (
        <div className="flex min-h-12 shrink-0 items-center justify-center gap-2 border-t border-[var(--border)]/60 px-3 py-2 text-[11px] text-[var(--muted)]">
          {query.isFetchingNextPage ? (
            <>
              <Spinner className="h-3.5 w-3.5 shrink-0" />
              <span>{t("constituentsLoadingMore")}</span>
            </>
          ) : (
            <>
              <span>{t("constituentsError")}</span>
              <button
                type="button"
                className="rounded border border-[var(--border)] px-2 py-0.5 text-[var(--foreground)] hover:bg-[var(--sidebar-hover)]"
                onClick={() => void query.fetchNextPage()}
              >
                {tCommon("retry")}
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
