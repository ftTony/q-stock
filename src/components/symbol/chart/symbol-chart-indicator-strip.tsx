"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { NavIconTooltip } from "@/components/ui/nav-icon-tooltip";

/** Main-strip indicators; others go behind「更多」unless already on. */
export const PRIMARY_INDICATOR_KEYS = new Set<keyof IndicatorFlags>(["ma"]);

type KeyLabel = readonly [keyof IndicatorFlags, string, string];

type Props = {
  flags: IndicatorFlags;
  keys: readonly KeyLabel[];
  onFlagToggle: (key: keyof IndicatorFlags) => void;
  label: string;
};

/** Desktop chart toolbar indicator chips with overflow menu (portal). */
export function SymbolChartIndicatorStrip({
  flags,
  keys,
  onFlagToggle,
  label,
}: Props) {
  const t = useTranslations("symbol");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const primary = keys.filter(([k]) => PRIMARY_INDICATOR_KEYS.has(k));
  const secondary = keys.filter(([k]) => !PRIMARY_INDICATOR_KEYS.has(k));
  const pinnedOn = secondary.filter(([k]) => flags[k]);
  const overflow = secondary.filter(([k]) => !flags[k]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) {
      setPos(null);
      return;
    }
    function place() {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      setPos({ top: r.bottom + 4, left: r.left });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      const node = e.target as Node;
      if (btnRef.current?.contains(node) || menuRef.current?.contains(node)) {
        return;
      }
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("click", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      className="hidden shrink-0 items-center gap-0.5 lg:flex"
      aria-label={label}
    >
      <span className="mx-1.5 h-3 w-px bg-[var(--border)]" aria-hidden />
      {primary.map(([key, text, nameKey]) => (
        <NavIconTooltip key={key} label={t(nameKey)} side="bottom">
          <button
            type="button"
            onClick={() => onFlagToggle(key)}
            data-active={flags[key]}
            aria-label={t(nameKey)}
            title={t(nameKey)}
            className="aw-toolbar-btn shrink-0"
          >
            {text}
          </button>
        </NavIconTooltip>
      ))}
      {pinnedOn.map(([key, text, nameKey]) => (
        <NavIconTooltip key={key} label={t(nameKey)} side="bottom">
          <button
            type="button"
            onClick={() => onFlagToggle(key)}
            data-active={flags[key]}
            aria-label={t(nameKey)}
            title={t(nameKey)}
            className="aw-toolbar-btn shrink-0"
          >
            {text}
          </button>
        </NavIconTooltip>
      ))}
      {overflow.length > 0 ? (
        <>
          <button
            ref={btnRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            data-active={open || undefined}
            className="aw-toolbar-btn shrink-0 text-[var(--muted)]"
            title={t("chartIndicatorsMore")}
            aria-expanded={open}
            aria-haspopup="menu"
          >
            {t("chartIndicatorsMore")}
          </button>
          {mounted && open && pos
            ? createPortal(
                <div
                  ref={menuRef}
                  role="menu"
                  className="fixed z-[90] min-w-[7.5rem] overflow-hidden rounded-none border border-[var(--border)] bg-[var(--panel)] py-1 shadow-lg"
                  style={{ top: pos.top, left: pos.left }}
                >
                  {overflow.map(([key, text, nameKey]) => (
                    <button
                      key={key}
                      type="button"
                      role="menuitem"
                      aria-label={t(nameKey)}
                      onClick={() => {
                        onFlagToggle(key);
                        setOpen(false);
                      }}
                      className="flex w-full items-center px-3 py-1.5 text-left text-[12px] text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                    >
                      {text} · {t(nameKey)}
                    </button>
                  ))}
                </div>,
                document.body,
              )
            : null}
        </>
      ) : null}
    </div>
  );
}
