"use client";

import { useCallback, useEffect, useState } from "react";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { validateUserIndicatorSourceAsync } from "@/components/charts/indicators/user-indicator-worker-client";
import {
  createLocalUserChartIndicator,
  deleteUserChartIndicatorCloud,
  listUserChartIndicators,
  pullUserChartIndicatorsFromCloud,
  schedulePushDirtyUserChartIndicators,
  upsertLocalUserChartIndicator,
} from "@/components/charts/indicators/chart-user-indicator-store";
import {
  userIndicatorFlagId,
  type UserChartIndicatorScript,
  type UserIndicatorLang,
  type UserIndicatorPane,
} from "@/components/charts/indicators/chart-user-indicator-types";
import { flagOn } from "@/components/charts/indicators/chart-indicator-library-helpers";
import { notifyUserIndicatorsChanged } from "@/components/charts/indicators/chart-user-indicator-register";
import { QtSelect } from "@/components/ui/qt-select";

type Props = {
  flags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
  onCountChanged?: () => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};

/** Custom indicators list + editor (TS runnable; Python coming soon). */
export function ChartIndicatorLibraryCustomPane({
  flags,
  onFlagToggle,
  onCountChanged,
  t,
}: Props) {
  function onScriptsChanged() {
    notifyUserIndicatorsChanged();
    onCountChanged?.();
  }
  const [items, setItems] = useState<UserChartIndicatorScript[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  const refresh = useCallback(() => {
    const next = listUserChartIndicators();
    setItems(next);
    setSelectedId((prev) =>
      prev && next.some((r) => r.id === prev) ? prev : next[0]?.id ?? null,
    );
  }, []);

  useEffect(() => {
    refresh();
    void pullUserChartIndicatorsFromCloud()
      .then(() => {
        refresh();
        setSyncNote(t("indicatorCustomSyncOk"));
      })
      .catch(() => {
        setSyncNote(t("indicatorCustomSyncLocal"));
      });
  }, [refresh, t]);

  const selected = items.find((r) => r.id === selectedId) ?? null;
  const flagId = selected ? userIndicatorFlagId(selected.id) : null;
  const onChart = flagId ? flagOn(flags, flagId) : false;

  function patchSelected(
    patch: Partial<
      Pick<
        UserChartIndicatorScript,
        "name" | "shortLabel" | "lang" | "pane" | "source"
      >
    >,
  ) {
    if (!selected) return;
    setError(null);
    try {
      const next = upsertLocalUserChartIndicator({
        ...selected,
        ...patch,
        updatedAt: new Date().toISOString(),
        dirty: true,
      });
      schedulePushDirtyUserChartIndicators();
      refresh();
      setSelectedId(next.id);
      onScriptsChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function onCreate() {
    setError(null);
    try {
      const row = createLocalUserChartIndicator();
      schedulePushDirtyUserChartIndicators();
      refresh();
      setSelectedId(row.id);
      onScriptsChanged();
    } catch {
      setError(t("indicatorCustomLimit"));
    }
  }

  async function onDelete() {
    if (!selected) return;
    if (flagId && onChart) onFlagToggle(flagId);
    try {
      await deleteUserChartIndicatorCloud(selected.id);
    } catch {
      /* local already removed */
    }
    refresh();
    onScriptsChanged();
  }

  async function onSaveValidate() {
    if (!selected) return;
    if (selected.lang === "py") {
      setError(t("indicatorCustomPythonSoon"));
      return;
    }
    const result = await validateUserIndicatorSourceAsync(selected.source);
    if (!result.ok) {
      setError(result.error ?? t("indicatorCustomInvalid"));
      return;
    }
    setError(null);
    setSyncNote(t("indicatorCustomSaved"));
    schedulePushDirtyUserChartIndicators();
    onScriptsChanged();
  }

  async function onToggleChart() {
    if (!selected || !flagId) return;
    if (selected.lang === "py") {
      setError(t("indicatorCustomPythonSoon"));
      return;
    }
    const result = await validateUserIndicatorSourceAsync(selected.source);
    if (!result.ok) {
      setError(result.error ?? t("indicatorCustomInvalid"));
      return;
    }
    setError(null);
    onScriptsChanged();
    onFlagToggle(flagId);
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {/* Narrow script list */}
      <div className="flex w-[9.5rem] shrink-0 flex-col border-r border-[var(--aw-hairline,var(--border))] sm:w-44">
        <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-[var(--aw-hairline,var(--border))] px-2 text-[12px] font-medium text-[var(--muted)]">
          <span className="truncate">{t("indicatorCustomTitle")}</span>
          <button
            type="button"
            onClick={onCreate}
            className="qt-btn qt-btn-ghost h-7 shrink-0 rounded-none px-1.5 text-[11px]"
          >
            {t("indicatorCustomNew")}
          </button>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto qt-scroll">
          {items.length === 0 ? (
            <li className="px-2 py-6 text-center text-[11px] text-[var(--muted)]">
              {t("indicatorCustomEmpty")}
            </li>
          ) : (
            items.map((row) => {
              const active = selectedId === row.id;
              const fid = userIndicatorFlagId(row.id);
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    className={`flex h-9 w-full items-center justify-between gap-1 px-2 text-left text-[12px] ${
                      active
                        ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <span className="truncate font-medium">
                      {row.shortLabel}
                    </span>
                    {flagOn(flags, fid) ? (
                      <span className="shrink-0 text-[10px] text-[var(--brand-text)]">
                        {t("indicatorLibraryOn")}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {/* Wide editor column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-2 sm:grid-cols-4">
              <label className="text-[11px] text-[var(--muted)]">
                {t("indicatorCustomName")}
                <input
                  className="qt-input mt-0.5 h-8 w-full rounded-none px-2 text-[12px]"
                  value={selected.name}
                  onChange={(e) => patchSelected({ name: e.target.value })}
                />
              </label>
              <label className="text-[11px] text-[var(--muted)]">
                {t("indicatorCustomShort")}
                <input
                  className="qt-input mt-0.5 h-8 w-full rounded-none px-2 text-[12px]"
                  value={selected.shortLabel}
                  onChange={(e) =>
                    patchSelected({ shortLabel: e.target.value })
                  }
                />
              </label>
              <label className="text-[11px] text-[var(--muted)]">
                {t("indicatorCustomLang")}
                <QtSelect
                  className="mt-0.5"
                  triggerClassName="h-8 rounded-none px-2 text-[12px]"
                  aria-label={t("indicatorCustomLang")}
                  value={selected.lang}
                  onChange={(v) =>
                    patchSelected({ lang: v as UserIndicatorLang })
                  }
                  options={[
                    { value: "ts", label: "TypeScript" },
                    { value: "py", label: "Python" },
                  ]}
                />
              </label>
              <label className="text-[11px] text-[var(--muted)]">
                {t("indicatorCustomPane")}
                <QtSelect
                  className="mt-0.5"
                  triggerClassName="h-8 rounded-none px-2 text-[12px]"
                  aria-label={t("indicatorCustomPane")}
                  value={selected.pane}
                  onChange={(v) =>
                    patchSelected({ pane: v as UserIndicatorPane })
                  }
                  options={[
                    {
                      value: "separate",
                      label: t("indicatorCustomPaneSeparate"),
                    },
                    {
                      value: "candle",
                      label: t("indicatorCustomPaneCandle"),
                    },
                  ]}
                />
              </label>
            </div>

            <div className="flex min-h-0 flex-1 flex-col px-3 pt-2">
              {selected.lang === "py" ? (
                <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                  {t("indicatorCustomPythonSoon")}
                </p>
              ) : (
                <label className="flex min-h-0 flex-1 flex-col text-[11px] text-[var(--muted)]">
                  <span className="mb-1 shrink-0">
                    {t("indicatorCustomSource")}
                  </span>
                  <p className="mb-1.5 shrink-0 text-[11px] leading-snug text-[var(--muted)]">
                    {t("indicatorCustomApiHint")}
                  </p>
                  <textarea
                    className="qt-input min-h-0 w-full flex-1 resize-none rounded-none px-2.5 py-2 font-mono text-[12px] leading-relaxed"
                    value={selected.source}
                    onChange={(e) => patchSelected({ source: e.target.value })}
                    spellCheck={false}
                  />
                </label>
              )}
              {error ? (
                <p className="mt-1.5 shrink-0 text-[11px] text-[var(--danger)]">
                  {error}
                </p>
              ) : syncNote ? (
                <p className="mt-1.5 shrink-0 text-[11px] text-[var(--muted)]">
                  {syncNote}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-[var(--aw-hairline,var(--border))] px-3 py-2">
              <button
                type="button"
                onClick={onToggleChart}
                disabled={selected.lang === "py"}
                className="qt-btn qt-btn-primary inline-flex h-8 items-center justify-center rounded-none px-3 text-[12px] font-medium disabled:opacity-50"
              >
                {onChart
                  ? t("indicatorLibraryRemove")
                  : t("indicatorLibraryAdd")}
              </button>
              <button
                type="button"
                onClick={onSaveValidate}
                className="qt-btn qt-btn-ghost inline-flex h-8 items-center justify-center rounded-none border border-[var(--aw-hairline,var(--border))] px-3 text-[12px]"
              >
                {t("indicatorCustomSave")}
              </button>
              <button
                type="button"
                onClick={() => void onDelete()}
                className="qt-btn qt-btn-ghost ml-auto inline-flex h-8 items-center justify-center rounded-none px-3 text-[12px] !text-[var(--danger)] hover:!bg-[var(--surface-2)] hover:!text-[var(--danger)]"
              >
                {t("indicatorCustomDelete")}
              </button>
            </div>
          </>
        ) : (
          <p className="px-3 py-8 text-[12px] text-[var(--muted)]">
            {t("indicatorCustomEmpty")}
          </p>
        )}
      </div>
    </div>
  );
}
