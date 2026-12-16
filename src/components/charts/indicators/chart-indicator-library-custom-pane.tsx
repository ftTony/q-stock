"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import {
  createLocalUserChartIndicator,
  deleteUserChartIndicatorCloud,
  listUserChartIndicators,
  pullUserChartIndicatorsFromCloud,
  schedulePushDirtyUserChartIndicators,
} from "@/components/charts/indicators/chart-user-indicator-store";
import {
  userIndicatorFlagId,
  type UserChartIndicatorScript,
} from "@/components/charts/indicators/chart-user-indicator-types";
import { flagOn } from "@/components/charts/indicators/chart-indicator-library-helpers";
import { notifyUserIndicatorsChanged } from "@/components/charts/indicators/chart-user-indicator-register";
import { prefetchCustomIndicatorEditorDock } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { useCustomIndicatorEditorStore } from "@/stores/custom-indicator-editor-store";

type Props = {
  flags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
  onCountChanged?: () => void;
  onCloseLibrary?: () => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};

/** Custom hub as script picker — row opens chart-bottom editor; hover delete. */
export function ChartIndicatorLibraryCustomPane({
  flags,
  onFlagToggle,
  onCountChanged,
  onCloseLibrary,
  t,
}: Props) {
  const openEditor = useCustomIndicatorEditorStore((s) => s.openEditor);
  const closeEditor = useCustomIndicatorEditorStore((s) => s.closeEditor);
  const editingId = useCustomIndicatorEditorStore((s) => s.scriptId);
  const [items, setItems] = useState<UserChartIndicatorScript[]>([]);
  // Parent often passes an inline callback; keep it out of effect deps or
  // refresh → onCountChanged → re-render → new callback → infinite loop.
  const onCountChangedRef = useRef(onCountChanged);
  onCountChangedRef.current = onCountChanged;

  const refresh = useCallback(() => {
    setItems(listUserChartIndicators());
    onCountChangedRef.current?.();
  }, []);

  useEffect(() => {
    refresh();
    void prefetchCustomIndicatorEditorDock();
    void pullUserChartIndicatorsFromCloud()
      .then(() => refresh())
      .catch(() => refresh());
  }, [refresh]);

  function openDock(scriptId?: string) {
    void prefetchCustomIndicatorEditorDock();
    let id = scriptId;
    if (!id) {
      try {
        id = createLocalUserChartIndicator().id;
        schedulePushDirtyUserChartIndicators();
        notifyUserIndicatorsChanged();
        refresh();
      } catch {
        return;
      }
    }
    openEditor({ scriptId: id });
    onCloseLibrary?.();
  }

  async function onDeleteRow(scriptId: string) {
    const fid = userIndicatorFlagId(scriptId);
    if (flagOn(flags, fid)) onFlagToggle(fid);
    if (editingId === scriptId) closeEditor();
    try {
      await deleteUserChartIndicatorCloud(scriptId);
    } catch {
      /* local removed */
    }
    notifyUserIndicatorsChanged();
    refresh();
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[12px] font-medium text-[var(--muted)]">
            {t("indicatorCustomTitle")}
          </span>
          {items.length > 0 ? (
            <span className="shrink-0 tabular-nums text-[11px] text-[var(--muted)] opacity-70">
              {items.length}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => openDock()}
          className="qt-btn qt-btn-ghost h-7 shrink-0 rounded-none px-2 text-[11px]"
        >
          {t("indicatorCustomNew")}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5 py-8 text-center">
          <span
            className="flex h-10 w-10 items-center justify-center border border-[var(--aw-hairline,var(--border))] text-[15px] text-[var(--muted)]"
            aria-hidden
          >
            {"</>"}
          </span>
          <div className="max-w-[15rem] space-y-1">
            <p className="text-[13px] font-medium text-[var(--foreground)]">
              {t("indicatorCustomEmptyTitle")}
            </p>
            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              {t("indicatorCustomEmptyBody")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openDock()}
            className="qt-btn qt-btn-primary h-8 rounded-none px-3 text-[12px]"
          >
            {t("indicatorCustomWriteFirst")}
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className="flex h-7 shrink-0 items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 text-[11px] text-[var(--muted)]"
            aria-hidden
          >
            <span className="min-w-0 flex-1 truncate">
              {t("indicatorCustomName")}
            </span>
            <span className="w-14 shrink-0 truncate">
              {t("indicatorCustomShort")}
            </span>
            {/* Match open-editor + delete hit areas so columns line up */}
            <span className="w-[7.25rem] shrink-0" />
          </div>
          <ul
            className="min-h-0 flex-1 overflow-y-auto qt-scroll"
            role="listbox"
            aria-label={t("indicatorCustomTitle")}
          >
            {items.map((row) => {
              const fid = userIndicatorFlagId(row.id);
              const onChart = flagOn(flags, fid);
              return (
                <li
                  key={row.id}
                  role="option"
                  aria-selected={false}
                  className="group flex h-9 items-center gap-2 border-b border-transparent hover:bg-[var(--surface-2)]"
                >
                  <button
                    type="button"
                    onClick={() => openDock(row.id)}
                    aria-label={`${row.name} · ${t("indicatorCustomShort")} ${row.shortLabel}`}
                    className="flex min-w-0 flex-1 items-center gap-2 px-3 text-left text-[12px] text-[var(--foreground)]"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {row.name}
                    </span>
                    <span
                      className="w-14 shrink-0 truncate border border-[var(--aw-hairline,var(--border))] px-1 py-0.5 text-center text-[11px] font-medium tabular-nums tracking-wide text-[var(--muted)]"
                      title={t("indicatorCustomShort")}
                    >
                      {row.shortLabel}
                    </span>
                    {onChart ? (
                      <span className="w-[5.25rem] shrink-0 text-right text-[12px] text-[var(--brand-text)]">
                        {t("indicatorLibraryOn")}
                      </span>
                    ) : (
                      <span
                        className="w-[5.25rem] shrink-0 text-right text-[12px] text-[var(--muted)] opacity-0 group-hover:opacity-80"
                        aria-hidden
                      >
                        {t("indicatorCustomOpenEditor")}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDeleteRow(row.id);
                    }}
                    className="mr-2 inline-flex h-8 w-8 shrink-0 items-center justify-center text-[var(--muted)] opacity-0 hover:bg-[var(--panel)] hover:text-[var(--danger)] group-hover:opacity-100"
                    aria-label={t("indicatorCustomDelete")}
                    title={t("indicatorCustomDelete")}
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden
                    >
                      <path d="M4 7h16M9 7V5h6v2M8 7l1 12h6l1-12" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
