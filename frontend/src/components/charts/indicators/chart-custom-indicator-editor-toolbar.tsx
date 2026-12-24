"use client";

import type { ReactNode } from "react";
import type {
  UserIndicatorLang,
  UserIndicatorPane,
} from "@/components/charts/indicators/chart-user-indicator-types";
import { ChartCustomIndicatorEditorMoreMenu } from "@/components/charts/indicators/chart-custom-indicator-editor-more-menu";
import { ChartCustomIndicatorScriptSwitcher } from "@/components/charts/indicators/chart-custom-indicator-script-switcher";
import { QtSelect } from "@/components/ui/qt-select";

type TFn = {
  (key: string): string;
  has?: (key: string) => boolean;
};

type Props = {
  t: TFn;
  scriptId: string;
  name: string;
  shortLabel: string;
  lang: UserIndicatorLang;
  pane: UserIndicatorPane;
  consoleOpen: boolean;
  expanded: boolean;
  canUndo: boolean;
  canRedo: boolean;
  editorDisabled: boolean;
  onSwitchScript: (id: string) => void;
  onName: (v: string) => void;
  onShortLabel: (v: string) => void;
  onPane: (v: UserIndicatorPane) => void;
  onLang: (v: UserIndicatorLang) => void;
  onUndo: () => void;
  onRedo: () => void;
  onValidateSave: () => void;
  onUpdateChart: () => void;
  onToggleExpanded: () => void;
  onToggleConsole: () => void;
  onOpenManual: () => void;
  onDelete: () => void;
  onClose: () => void;
};

function IconBtn({
  label,
  title,
  disabled,
  onClick,
  children,
}: {
  label: string;
  title?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)] disabled:pointer-events-none disabled:opacity-40"
      aria-label={label}
      title={title ?? label}
    >
      {children}
    </button>
  );
}

/** Compact top chrome: meta fields + icon actions (plan A). */
export function ChartCustomIndicatorEditorToolbar({
  t,
  scriptId,
  name,
  shortLabel,
  lang,
  pane,
  consoleOpen,
  expanded,
  canUndo,
  canRedo,
  editorDisabled,
  onSwitchScript,
  onName,
  onShortLabel,
  onPane,
  onLang,
  onUndo,
  onRedo,
  onValidateSave,
  onUpdateChart,
  onToggleExpanded,
  onToggleConsole,
  onOpenManual,
  onDelete,
  onClose,
}: Props) {
  const title =
    t.has?.("indicatorCustomEditorTitle")
      ? t("indicatorCustomEditorTitle")
      : t("indicatorCustomTitle");
  const switchLabel = t.has?.("indicatorCustomSwitchScript")
    ? t("indicatorCustomSwitchScript")
    : t("indicatorCustomTitle");

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[var(--aw-hairline,var(--border))] px-2">
      <div className="flex min-w-0 shrink-0 items-center gap-1 px-1">
        <span className="shrink-0 text-[12px] font-medium text-[var(--foreground)]">
          {title}
        </span>
        <ChartCustomIndicatorScriptSwitcher
          scriptId={scriptId}
          label={name || shortLabel}
          switchLabel={switchLabel}
          onSelect={onSwitchScript}
        />
      </div>

      <span
        className="mx-0.5 h-3.5 w-px shrink-0 bg-[var(--aw-hairline,var(--border))]"
        aria-hidden
      />

      <input
        className="qt-input h-7 w-[7.5rem] shrink-0 !rounded-none px-1.5 text-[11px]"
        value={name}
        onChange={(e) => onName(e.target.value)}
        aria-label={t("indicatorCustomName")}
        title={t("indicatorCustomName")}
        placeholder={t("indicatorCustomName")}
      />
      <input
        className="qt-input h-7 w-[3.75rem] shrink-0 !rounded-none px-1.5 text-[11px] tabular-nums"
        value={shortLabel}
        onChange={(e) => onShortLabel(e.target.value)}
        aria-label={t("indicatorCustomShort")}
        title={t("indicatorCustomShort")}
        placeholder={t("indicatorCustomShort")}
      />
      <QtSelect
        className="w-[5.5rem] shrink-0"
        triggerClassName="h-7 !rounded-none px-1.5 text-[11px]"
        value={pane}
        onChange={(v) => onPane(v as UserIndicatorPane)}
        aria-label={t("indicatorCustomPane")}
        options={[
          { value: "separate", label: t("indicatorCustomPaneSeparate") },
          { value: "candle", label: t("indicatorCustomPaneCandle") },
        ]}
      />
      <QtSelect
        className="w-[7rem] shrink-0"
        triggerClassName="h-7 !rounded-none px-1.5 text-[11px]"
        value={lang}
        onChange={(v) => onLang(v as UserIndicatorLang)}
        aria-label={t("indicatorCustomLang")}
        options={[
          { value: "ts", label: "TypeScript" },
          { value: "py", label: "Python" },
        ]}
      />

      <div className="min-w-0 flex-1" aria-hidden />

      <IconBtn
        label={t("indicatorCustomUndo")}
        disabled={editorDisabled || !canUndo}
        onClick={onUndo}
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M3 7v6h6" />
          <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6.7 2.9L3 13" />
        </svg>
      </IconBtn>
      <IconBtn
        label={t("indicatorCustomRedo")}
        disabled={editorDisabled || !canRedo}
        onClick={onRedo}
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M21 7v6h-6" />
          <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6.7 2.9L21 13" />
        </svg>
      </IconBtn>
      <IconBtn
        label={t("indicatorCustomSave")}
        disabled={editorDisabled}
        onClick={onValidateSave}
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M5 3h11l3 3v15H5z" />
          <path d="M8 3v6h8V3M8 21v-7h8v7" />
        </svg>
      </IconBtn>

      <button
        type="button"
        onClick={onUpdateChart}
        disabled={lang === "py"}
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

      <IconBtn
        label={
          expanded ? t("indicatorCustomCollapse") : t("indicatorCustomExpand")
        }
        onClick={onToggleExpanded}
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
      </IconBtn>

      <ChartCustomIndicatorEditorMoreMenu
        consoleOpen={consoleOpen}
        t={t}
        onToggleConsole={onToggleConsole}
        onOpenManual={onOpenManual}
        onDelete={onDelete}
      />

      <IconBtn label={t("indicatorLibraryClose")} onClick={onClose}>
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
      </IconBtn>
    </div>
  );
}
