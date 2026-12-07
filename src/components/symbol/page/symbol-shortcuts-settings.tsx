"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { SHORTCUT_ACTIONS, cloneDefaultKeymap } from "@/lib/shortcuts/defaults";
import { eventToChord, formatChordLabel } from "@/lib/shortcuts/chord";
import {
  clearActionOverride,
  readEffectiveKeymap,
  resetShortcutOverrides,
  setActionChord,
} from "@/lib/shortcuts/storage";
import type { ShortcutActionId, ShortcutKeymap } from "@/lib/shortcuts/types";
import type { ShortcutGroupId } from "@/lib/shortcuts/types";

const GROUP_ORDER: ShortcutGroupId[] = ["nav", "chart", "discipline"];

type Props = {
  /** Bump to re-read keymap after external reset. */
  revision?: number;
  /** When true, omit the in-list “reset all” (footer owns it). */
  hideResetAll?: boolean;
};

export function SymbolShortcutsSettings({
  revision = 0,
  hideResetAll = false,
}: Props) {
  const t = useTranslations("shortcuts");
  const [map, setMap] = useState<ShortcutKeymap>(() => readEffectiveKeymap());
  const [recording, setRecording] = useState<ShortcutActionId | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMap(readEffectiveKeymap());
  }, [revision]);

  useEffect(() => {
    if (!recording) return;
    function onKey(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecording(null);
        setError(null);
        return;
      }
      const chord = eventToChord(e);
      if (!chord || !recording) return;
      const actionId = recording;
      const result = setActionChord(actionId, chord);
      if (!result.ok) {
        if (result.reason === "forbidden") {
          setError(t("errForbidden"));
          return;
        }
        const other = SHORTCUT_ACTIONS.find(
          (a) => a.id === result.conflictWith,
        );
        setError(
          t("errConflict", {
            action: other ? t(other.labelKey) : "—",
          }),
        );
        return;
      }
      setMap(result.map);
      setRecording(null);
      setError(null);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording, t]);

  const onResetOne = useCallback((id: ShortcutActionId) => {
    setMap(clearActionOverride(id));
    setError(null);
    setRecording(null);
  }, []);

  const onResetAll = useCallback(() => {
    resetShortcutOverrides();
    setMap(cloneDefaultKeymap());
    setError(null);
    setRecording(null);
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-[12px] leading-snug text-[var(--muted)]">{t("settingsHint")}</p>
      {error ? (
        <p className="text-[12px] text-[var(--down)]" role="alert">
          {error}
        </p>
      ) : null}
      {GROUP_ORDER.map((group) => {
        const rows = SHORTCUT_ACTIONS.filter((a) => a.group === group);
        return (
          <section key={group}>
            <h3 className="mb-2 text-[12px] font-medium text-[var(--foreground)]">
              {t(`group_${group}`)}
            </h3>
            <ul className="divide-y divide-[var(--border)] border border-[var(--border)]">
              {rows.map((a) => {
                const isRec = recording === a.id;
                return (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center gap-2 px-3 py-2"
                  >
                    <span className="min-w-0 flex-1 text-[12px]">
                      {t(a.labelKey)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRecording(isRec ? null : a.id);
                      }}
                      className={`min-w-[4.5rem] border px-2 py-1 font-mono text-[11px] tabular-nums ${
                        isRec
                          ? "border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] text-[var(--brand-text)]"
                          : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      {isRec ? t("recording") : formatChordLabel(map[a.id])}
                    </button>
                    <button
                      type="button"
                      className="text-[11px] text-[var(--brand-text)] hover:underline"
                      onClick={() => onResetOne(a.id)}
                    >
                      {t("resetOne")}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {hideResetAll ? null : (
        <button
          type="button"
          className="text-[12px] text-[var(--brand-text)] hover:underline"
          onClick={onResetAll}
        >
          {t("resetAll")}
        </button>
      )}
    </div>
  );
}
