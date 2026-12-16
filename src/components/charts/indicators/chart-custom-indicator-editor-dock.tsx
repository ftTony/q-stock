"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { validateUserIndicatorSourceAsync } from "@/components/charts/indicators/user-indicator-worker-client";
import {
  createLocalUserChartIndicator,
  deleteUserChartIndicatorCloud,
  getUserChartIndicator,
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
import { ChartCustomIndicatorApiManual } from "@/components/charts/indicators/chart-custom-indicator-api-manual";
import { ChartCustomIndicatorEditorConsole } from "@/components/charts/indicators/chart-custom-indicator-editor-console";
import { ChartCustomIndicatorEditorMoreMenu } from "@/components/charts/indicators/chart-custom-indicator-editor-more-menu";
import { ChartCustomIndicatorScriptSwitcher } from "@/components/charts/indicators/chart-custom-indicator-script-switcher";
import { useCustomIndicatorDockResize } from "@/components/charts/indicators/use-custom-indicator-dock-resize";
import { InlineLoading } from "@/components/ui/panel-skeleton";
import { useCustomIndicatorEditorStore } from "@/stores/custom-indicator-editor-store";

function ChartCustomIndicatorCodeEditorLoading() {
  const t = useTranslations("common");
  return (
    <div
      className="flex min-h-[8rem] flex-1 items-center justify-center"
      role="status"
      aria-busy="true"
    >
      <InlineLoading label={t("loading")} />
    </div>
  );
}

const ChartCustomIndicatorCodeEditor = dynamic(
  () =>
    import("@/components/charts/indicators/chart-custom-indicator-code-editor").then(
      (m) => ({ default: m.ChartCustomIndicatorCodeEditor }),
    ),
  {
    ssr: false,
    loading: () => <ChartCustomIndicatorCodeEditorLoading />,
  },
);

type Props = {
  flags: IndicatorFlags;
  onFlagToggle: (key: string) => void;
  /** `pane` fills stack-bottom tab; `dock` is legacy chart-bottom strip. */
  layout?: "pane" | "dock";
};

type Draft = Pick<
  UserChartIndicatorScript,
  "name" | "shortLabel" | "lang" | "pane" | "source"
>;

type ConsoleTone = "ok" | "error" | "muted";

function readScript(scriptId: string): UserChartIndicatorScript | null {
  return getUserChartIndicator(scriptId) ?? null;
}

/** Script editor — stack-bottom pane (default) or legacy chart-bottom dock. */
export function ChartCustomIndicatorEditorDock({
  flags,
  onFlagToggle,
  layout = "pane",
}: Props) {
  const t = useTranslations("symbol");
  const open = useCustomIndicatorEditorStore((s) => s.open);
  const scriptId = useCustomIndicatorEditorStore((s) => s.scriptId);
  const openEditor = useCustomIndicatorEditorStore((s) => s.openEditor);
  const closeEditor = useCustomIndicatorEditorStore((s) => s.closeEditor);
  const isPane = layout === "pane";

  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<{
    message: string;
    line?: number;
    column?: number;
  } | null>(null);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleMsg, setConsoleMsg] = useState<string | null>(null);
  const [consoleTone, setConsoleTone] = useState<ConsoleTone>("muted");
  const [expanded, setExpanded] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dockResize = useCustomIndicatorDockResize();

  useEffect(() => {
    if (!scriptId) {
      setDraft(null);
      return;
    }
    const row = readScript(scriptId);
    if (!row) {
      setDraft(null);
      return;
    }
    setDraft({
      name: row.name,
      shortLabel: row.shortLabel,
      lang: row.lang,
      pane: row.pane,
      source: row.source,
    });
    setError(null);
    setConsoleMsg(null);
    setConsoleTone("muted");
    setConsoleOpen(false);
    setExpanded(false);
  }, [scriptId]);

  useEffect(() => {
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "F1") {
        e.preventDefault();
        setManualOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && expanded) {
        e.preventDefault();
        setExpanded(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, expanded]);

  const persistDraft = useCallback(
    (next: Draft, notify = false) => {
      if (!scriptId) return;
      const row = readScript(scriptId);
      if (!row) return;
      try {
        upsertLocalUserChartIndicator({
          ...row,
          ...next,
          updatedAt: new Date().toISOString(),
          dirty: true,
        });
        schedulePushDirtyUserChartIndicators();
        if (notify) notifyUserIndicatorsChanged();
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        setError({ message });
        setConsoleMsg(message);
        setConsoleTone("error");
        setConsoleOpen(true);
      }
    },
    [scriptId],
  );

  const patchDraft = useCallback(
    (partial: Partial<Draft>) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...partial };
        if (persistTimer.current) clearTimeout(persistTimer.current);
        persistTimer.current = setTimeout(() => persistDraft(next), 200);
        return next;
      });
      setError(null);
      setConsoleMsg(null);
      setConsoleTone("muted");
    },
    [persistDraft],
  );

  const flagId = scriptId ? userIndicatorFlagId(scriptId) : null;
  const onChart = flagId ? flagOn(flags, flagId) : false;

  async function ensureValidated(): Promise<boolean> {
    if (!draft || !scriptId) return false;
    if (draft.lang === "py") {
      const message = t("indicatorCustomPythonSoon");
      setError({ message });
      setConsoleMsg(message);
      setConsoleTone("error");
      setConsoleOpen(true);
      return false;
    }
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
      persistDraft(draft);
    }
    const result = await validateUserIndicatorSourceAsync(draft.source);
    if (!result.ok) {
      const message = result.error ?? t("indicatorCustomInvalid");
      setError({
        message,
        line: result.line,
        column: result.column,
      });
      setConsoleMsg(message);
      setConsoleTone("error");
      setConsoleOpen(true);
      return false;
    }
    setError(null);
    return true;
  }

  async function onValidateSave() {
    if (!draft) return;
    if (!(await ensureValidated())) return;
    persistDraft(draft, true);
    setConsoleMsg(t("indicatorCustomConsolePass"));
    setConsoleTone("ok");
    setConsoleOpen(true);
  }

  async function onUpdateChart() {
    if (!draft || !flagId) return;
    if (!(await ensureValidated())) return;
    persistDraft(draft, true);
    if (!onChart) onFlagToggle(flagId);
    setConsoleMsg(t("indicatorCustomUpdateChartDone"));
    setConsoleTone("ok");
    setConsoleOpen(true);
  }

  async function onToggleChart() {
    if (!draft || !flagId) return;
    if (!onChart && !(await ensureValidated())) return;
    if (!onChart) persistDraft(draft, true);
    else notifyUserIndicatorsChanged();
    onFlagToggle(flagId);
    setConsoleMsg(
      onChart
        ? t("indicatorLibraryRemove")
        : t("indicatorCustomUpdateChartDone"),
    );
    setConsoleTone("ok");
    setConsoleOpen(true);
  }

  async function onDelete() {
    if (!scriptId) return;
    if (flagId && onChart) onFlagToggle(flagId);
    try {
      await deleteUserChartIndicatorCloud(scriptId);
    } catch {
      /* local removed */
    }
    notifyUserIndicatorsChanged();
    closeEditor();
  }

  function flushPersist() {
    if (!draft || !scriptId || !persistTimer.current) return;
    clearTimeout(persistTimer.current);
    persistTimer.current = null;
    persistDraft(draft);
  }

  function onSwitchScript(nextId: string) {
    if (!nextId || nextId === scriptId) return;
    flushPersist();
    openEditor({ scriptId: nextId });
  }

  if (!isPane && (!open || !scriptId || !draft)) return null;

  if (isPane && (!scriptId || !draft)) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5 text-center"
        data-tour="tutorial-custom-indicator-editor"
      >
        <p className="text-[13px] font-medium text-[var(--foreground)]">
          {t("indicatorCustomEmptyTitle")}
        </p>
        <p className="max-w-[18rem] text-[12px] leading-relaxed text-[var(--muted)]">
          {t("indicatorCustomEmptyBody")}
        </p>
        <button
          type="button"
          className="qt-btn qt-btn-primary h-8 rounded-none px-3 text-[12px]"
          onClick={() => {
            try {
              const id = createLocalUserChartIndicator().id;
              schedulePushDirtyUserChartIndicators();
              notifyUserIndicatorsChanged();
              openEditor({ scriptId: id });
            } catch {
              /* limit */
            }
          }}
        >
          {t("indicatorCustomWriteFirst")}
        </button>
      </div>
    );
  }

  if (!draft) return null;

  const shellClass = expanded
    ? "aw-custom-indicator-dock qt-portal-shell fixed inset-0 z-[80] flex flex-col overflow-hidden border-0 bg-[var(--panel)]"
    : isPane
      ? "aw-custom-indicator-dock flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--panel)]"
      : "aw-custom-indicator-dock relative flex shrink-0 flex-col overflow-hidden bg-[var(--panel)]";

  return (
    <div
      className={shellClass}
      style={
        expanded || isPane ? undefined : { height: dockResize.height }
      }
      data-resizing={
        !isPane && dockResize.dragging ? "true" : undefined
      }
      data-tour="tutorial-custom-indicator-editor"
    >
      {!expanded && !isPane ? (
        <button
          type="button"
          className="aw-stack-bottom-resizer"
          aria-label={t("indicatorCustomResize")}
          data-dragging={dockResize.dragging ? "true" : undefined}
          onPointerDown={dockResize.onResizeStart}
        />
      ) : null}
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[var(--aw-hairline,var(--border))] px-2">
        <div className="flex min-w-0 items-center gap-1 px-1">
          <span className="shrink-0 text-[12px] font-medium text-[var(--foreground)]">
            {t.has("indicatorCustomEditorTitle")
              ? t("indicatorCustomEditorTitle")
              : t("indicatorCustomTitle")}
          </span>
          {scriptId ? (
            <ChartCustomIndicatorScriptSwitcher
              scriptId={scriptId}
              label={draft.name || draft.shortLabel}
              switchLabel={
                t.has("indicatorCustomSwitchScript")
                  ? t("indicatorCustomSwitchScript")
                  : t("indicatorCustomTitle")
              }
              onSelect={onSwitchScript}
            />
          ) : null}
        </div>
        <div className="min-w-0 flex-1" aria-hidden />
        <button
          type="button"
          onClick={() => void onUpdateChart()}
          disabled={draft.lang === "py"}
          className="qt-btn qt-btn-ghost h-7 shrink-0 gap-1 rounded-none px-2 text-[11px] disabled:opacity-50"
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="M4 12a8 8 0 0 1 14.2-4.5M20 12a8 8 0 0 1-14.2 4.5" />
            <path d="M18 3v5h-5M6 21v-5h5" />
          </svg>
          {t("indicatorCustomUpdateChart")}
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          aria-label={
            expanded
              ? t("indicatorCustomCollapse")
              : t("indicatorCustomExpand")
          }
          title={
            expanded
              ? t("indicatorCustomCollapse")
              : t("indicatorCustomExpand")
          }
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            {expanded ? (
              <path d="M9 9H5V5M15 9h4V5M9 15H5v4M15 15h4v4" />
            ) : (
              <path d="M9 3H3v6M15 3h6v6M9 21H3v-6M21 15v6h-6" />
            )}
          </svg>
        </button>
        <ChartCustomIndicatorEditorMoreMenu
          name={draft.name}
          shortLabel={draft.shortLabel}
          lang={draft.lang}
          pane={draft.pane}
          onChart={onChart}
          consoleOpen={consoleOpen}
          t={t}
          onName={(v) => patchDraft({ name: v })}
          onShortLabel={(v) => patchDraft({ shortLabel: v })}
          onLang={(v) => patchDraft({ lang: v })}
          onPane={(v) => patchDraft({ pane: v })}
          onValidateSave={() => void onValidateSave()}
          onToggleChart={() => void onToggleChart()}
          onToggleConsole={() => setConsoleOpen((v) => !v)}
          onOpenManual={() => setManualOpen(true)}
          onDelete={() => void onDelete()}
        />
        <button
          type="button"
          onClick={closeEditor}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          aria-label={t("indicatorLibraryClose")}
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {draft.lang === "py" ? (
            <p className="px-3 py-4 text-[12px] text-[var(--muted)]">
              {t("indicatorCustomPythonSoon")}
            </p>
          ) : (
            <ChartCustomIndicatorCodeEditor
              value={draft.source}
              onChange={(source) => patchDraft({ source })}
              error={error}
              className="rounded-none border-0 border-b-0"
            />
          )}
        </div>
        {manualOpen ? (
          <ChartCustomIndicatorApiManual
            title={t("indicatorCustomManual")}
            closeLabel={t("indicatorLibraryClose")}
            t={t}
            onClose={() => setManualOpen(false)}
          />
        ) : null}
      </div>

      {consoleOpen ? (
        <ChartCustomIndicatorEditorConsole
          title={t("indicatorCustomConsole")}
          closeLabel={t("indicatorCustomHideConsole")}
          message={consoleMsg}
          tone={consoleTone}
          onClose={() => setConsoleOpen(false)}
        />
      ) : null}
    </div>
  );
}
