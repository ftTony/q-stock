"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useTranslations } from "next-intl";
import { GlobalSymbolSearch } from "@/components/layout/global-symbol-search";
import { TopBarActions } from "@/components/layout/topbar-actions";
import { MarketCredentialsPrompt } from "@/components/settings/market-credentials-prompt";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useMarketCredsPromptVisible } from "@/hooks/use-market-creds-prompt-visible";
import {
  readSkipCloseLayoutConfirm,
  writeSkipCloseLayoutConfirm,
} from "@/lib/desk/close-layout-pref";
import type { DeskLayout } from "@/lib/desk/types";
import { DESK_LAYOUT_CAP } from "@/lib/desk/limits";

type Props = {
  layouts: DeskLayout[];
  activeLayoutId: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onSave: () => boolean;
  onAdd: () => void;
  onOpenToolbox: () => void;
};

/**
 * Desktop desk chrome — same contract as SymbolWorkbenchTopbar:
 * fixed 40px strip, tabs + save | optional creds | search + add + account.
 * Does not scroll with the canvas. Shell header stays hidden on desk desktop
 * (see MainAppShell).
 */
export function DeskTabBar({
  layouts,
  activeLayoutId,
  onSelect,
  onClose,
  onRename,
  onSave,
  onAdd,
  onOpenToolbox,
}: Props) {
  const t = useTranslations("desk");
  const { visible: promptVisible } = useMarketCredsPromptVisible();
  const atCap = layouts.length >= DESK_LAYOUT_CAP;
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);
  const [saveFlash, setSaveFlash] = useState<"idle" | "ok" | "err">("idle");
  const saveTimer = useRef<number | null>(null);
  const [pendingCloseId, setPendingCloseId] = useState<string | null>(null);
  const [dontRemind, setDontRemind] = useState(false);

  useEffect(() => {
    if (!renamingId) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [renamingId]);

  useEffect(() => {
    return () => {
      if (saveTimer.current != null) window.clearTimeout(saveTimer.current);
    };
  }, []);

  const startRename = useCallback((layout: DeskLayout) => {
    setRenamingId(layout.id);
    setRenameDraft(layout.name);
  }, []);

  const commitRename = useCallback(() => {
    if (!renamingId) return;
    const next = renameDraft.trim();
    if (next) onRename(renamingId, next);
    setRenamingId(null);
  }, [onRename, renameDraft, renamingId]);

  const onRenameKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitRename();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setRenamingId(null);
      }
    },
    [commitRename],
  );

  const handleSave = useCallback(() => {
    const ok = onSave();
    setSaveFlash(ok ? "ok" : "err");
    if (saveTimer.current != null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => setSaveFlash("idle"), 1800);
  }, [onSave]);

  const requestClose = useCallback(
    (id: string) => {
      if (readSkipCloseLayoutConfirm()) {
        onClose(id);
        return;
      }
      setDontRemind(false);
      setPendingCloseId(id);
    },
    [onClose],
  );

  const cancelClose = useCallback(() => {
    setPendingCloseId(null);
    setDontRemind(false);
  }, []);

  const confirmClose = useCallback(() => {
    if (!pendingCloseId) return;
    if (dontRemind) writeSkipCloseLayoutConfirm(true);
    onClose(pendingCloseId);
    setPendingCloseId(null);
    setDontRemind(false);
  }, [dontRemind, onClose, pendingCloseId]);

  return (
    <>
    <div className="desk-topbar sticky top-0 z-[51] box-border flex h-[var(--wb-topbar-h,40px)] max-h-[var(--wb-topbar-h,40px)] min-h-[var(--wb-topbar-h,40px)] w-full min-w-0 max-w-full shrink-0 items-stretch gap-2 overflow-hidden bg-[var(--panel)] px-2">
      <div className="flex min-h-0 min-w-0 flex-1 items-stretch overflow-hidden">
        <div
          className={`flex min-h-0 min-w-0 items-stretch overflow-hidden ${
            promptVisible ? "w-1/2 max-w-[50%] shrink-0" : "flex-1"
          }`}
        >
          <div
            role="tablist"
            aria-label={t("layoutTabs")}
            className="qt-scroll flex h-full min-w-0 flex-1 items-stretch overflow-x-auto"
          >
            {layouts.map((layout) => {
              const active = layout.id === activeLayoutId;
              const renaming = renamingId === layout.id;
              return (
                <div
                  key={layout.id}
                  className="group relative flex h-full min-w-0 shrink-0 items-stretch"
                  data-active={active ? "true" : undefined}
                >
                  {renaming ? (
                    <input
                      ref={renameInputRef}
                      value={renameDraft}
                      aria-label={t("renameLayout")}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={onRenameKeyDown}
                      maxLength={48}
                      className="qt-input mx-1 my-1 h-6 w-[7.5rem] min-w-0 rounded-none px-1.5 text-[12px] leading-none"
                    />
                  ) : (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      title={`${layout.name} · ${t("renameHint")}`}
                      onClick={() => onSelect(layout.id)}
                      onDoubleClick={(e) => {
                        e.preventDefault();
                        startRename(layout);
                      }}
                      className={`inline-flex h-full max-w-[10rem] items-center px-2.5 text-[12px] leading-none tracking-[-0.12px] ${
                        active
                          ? "bg-[color-mix(in_srgb,var(--brand-focus)_12%,transparent)] font-semibold text-[var(--foreground)]"
                          : "font-medium text-[var(--muted)] hover:bg-black/[0.03] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="truncate">{layout.name}</span>
                    </button>
                  )}
                  {!renaming ? (
                    <button
                      type="button"
                      aria-label={t("closeLayout", { name: layout.name })}
                      title={t("close")}
                      onClick={() => requestClose(layout.id)}
                      className={`inline-flex h-full w-6 shrink-0 items-center justify-center text-[var(--muted)] transition hover:bg-black/[0.04] hover:text-[var(--foreground)] ${
                        active
                          ? "opacity-70"
                          : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      <svg
                        className="h-3 w-3"
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        aria-hidden
                      >
                        <path d="M3 3l6 6M9 3L3 9" />
                      </svg>
                    </button>
                  ) : null}
                </div>
              );
            })}
            <button
              type="button"
              aria-label={t("newLayout")}
              title={
                atCap ? t("layoutCap", { cap: DESK_LAYOUT_CAP }) : t("newLayout")
              }
              disabled={atCap}
              onClick={onAdd}
              className="inline-flex h-full w-8 shrink-0 items-center justify-center text-[var(--muted)] transition hover:bg-black/[0.04] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M7 2v10M2 7h10" />
              </svg>
            </button>
            {/* Layout lifecycle — secondary ghost beside tabs, not co-equal with 添加组件. */}
            <button
              type="button"
              aria-label={t("saveLayout")}
              title={t("saveLayoutHint")}
              onClick={handleSave}
              disabled={!activeLayoutId}
              className={`ml-0.5 inline-flex h-full shrink-0 items-center gap-1 px-1.5 text-[11px] font-medium leading-none tracking-[-0.12px] transition disabled:cursor-not-allowed disabled:opacity-40 ${
                saveFlash === "ok"
                  ? "text-[var(--up)]"
                  : saveFlash === "err"
                    ? "text-[var(--down)]"
                    : "text-[var(--muted)] hover:bg-black/[0.04] hover:text-[var(--foreground)]"
              }`}
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M2.5 2.5h7.2L11.5 4.3V11.5H2.5V2.5z" />
                <path d="M4.5 2.5v3h4v-3M4.5 11.5v-4h5v4" />
              </svg>
              <span className="max-w-[4.5rem] truncate">
                {saveFlash === "ok"
                  ? t("saveLayoutDone")
                  : saveFlash === "err"
                    ? t("saveLayoutFail")
                    : t("saveLayout")}
              </span>
            </button>
          </div>
        </div>
        {promptVisible ? (
          <div className="flex min-w-0 w-1/2 max-w-[50%] shrink-0 items-center overflow-hidden">
            <MarketCredentialsPrompt inline />
          </div>
        ) : null}
      </div>

      <div className="relative z-10 flex shrink-0 items-center self-center gap-1.5 bg-[var(--panel)] pl-1.5">
        <GlobalSymbolSearch />
        <button
          type="button"
          aria-label={t("addComponent")}
          title={t("addComponent")}
          onClick={onOpenToolbox}
          disabled={!activeLayoutId}
          className="inline-flex h-8 items-center gap-1 px-2 text-[12px] font-semibold leading-none tracking-[-0.12px] text-[var(--brand-text)] transition hover:bg-[color-mix(in_srgb,var(--brand-focus)_10%,transparent)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <svg
            className="h-3.5 w-3.5 shrink-0"
            viewBox="0 0 14 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden
          >
            <rect x="1.5" y="1.5" width="4.5" height="4.5" />
            <rect x="8" y="1.5" width="4.5" height="4.5" />
            <rect x="1.5" y="8" width="4.5" height="4.5" />
            <path d="M10.25 8v4.5M8 10.25h4.5" />
          </svg>
          <span>{t("addComponent")}</span>
        </button>
        <TopBarActions showMarketStatus={false} showTheme showLanguage />
      </div>
    </div>

    <ConfirmDialog
      open={pendingCloseId != null}
      title={t("closeLayoutConfirmTitle")}
      description={t("closeLayoutConfirmBody")}
      cancelLabel={t("cancel")}
      confirmLabel={t("confirm")}
      showClose
      size="md"
      onCancel={cancelClose}
      onConfirm={confirmClose}
      footerStart={
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[var(--muted)] select-none">
          <input
            type="checkbox"
            checked={dontRemind}
            onChange={(e) => setDontRemind(e.target.checked)}
            className="h-3.5 w-3.5 shrink-0 accent-[var(--brand)]"
          />
          <span>{t("closeLayoutDontRemind")}</span>
        </label>
      }
    />
    </>
  );
}
