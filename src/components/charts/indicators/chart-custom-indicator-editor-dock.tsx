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
} from "@/components/charts/indicators/chart-user-indicator-types";
import { flagOn } from "@/components/charts/indicators/chart-indicator-library-helpers";
import { notifyUserIndicatorsChanged } from "@/components/charts/indicators/chart-user-indicator-register";
import { ChartCustomIndicatorApiManual } from "@/components/charts/indicators/chart-custom-indicator-api-manual";
import type { ChartCustomIndicatorCodeEditorHandle } from "@/components/charts/indicators/chart-custom-indicator-code-editor";
import { ChartCustomIndicatorEditorConsole } from "@/components/charts/indicators/chart-custom-indicator-editor-console";
import { ChartCustomIndicatorEditorToolbar } from "@/components/charts/indicators/chart-custom-indicator-editor-toolbar";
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
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<ChartCustomIndicatorCodeEditorHandle | null>(null);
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
    setCanUndo(false);
    setCanRedo(false);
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
      {scriptId ? (
        <ChartCustomIndicatorEditorToolbar
          t={t}
          scriptId={scriptId}
          name={draft.name}
          shortLabel={draft.shortLabel}
          lang={draft.lang}
          pane={draft.pane}
          consoleOpen={consoleOpen}
          expanded={expanded}
          canUndo={canUndo}
          canRedo={canRedo}
          editorDisabled={draft.lang === "py"}
          onSwitchScript={onSwitchScript}
          onName={(v) => patchDraft({ name: v })}
          onShortLabel={(v) => patchDraft({ shortLabel: v })}
          onPane={(v) => patchDraft({ pane: v })}
          onLang={(v) => patchDraft({ lang: v })}
          onUndo={() => editorRef.current?.undo()}
          onRedo={() => editorRef.current?.redo()}
          onValidateSave={() => void onValidateSave()}
          onUpdateChart={() => void onUpdateChart()}
          onToggleExpanded={() => setExpanded((v) => !v)}
          onToggleConsole={() => setConsoleOpen((v) => !v)}
          onOpenManual={() => setManualOpen(true)}
          onDelete={() => void onDelete()}
          onClose={closeEditor}
        />
      ) : null}

      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {draft.lang === "py" ? (
            <p className="px-3 py-4 text-[12px] text-[var(--muted)]">
              {t("indicatorCustomPythonSoon")}
            </p>
          ) : (
            <ChartCustomIndicatorCodeEditor
              key={scriptId}
              ref={editorRef}
              value={draft.source}
              onChange={(source) => patchDraft({ source })}
              error={error}
              onHistoryChange={(s) => {
                setCanUndo(s.canUndo);
                setCanRedo(s.canRedo);
              }}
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
