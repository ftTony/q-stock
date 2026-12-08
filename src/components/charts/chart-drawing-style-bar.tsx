"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import {
  DRAWING_LINE_WIDTHS,
  DRAWING_STYLE_COLORS,
  DRAWING_TEXT_SIZES,
  type DrawingSelection,
  type DrawingLineStyle,
  type DrawingStylePatch,
} from "@/components/charts/chart-user-drawing";

type Props = {
  selection: DrawingSelection;
  onChange: (patch: DrawingStylePatch) => void;
  onDelete: () => void;
};

function Divider() {
  return (
    <span
      className="mx-0.5 h-4 w-px shrink-0 bg-[var(--aw-hairline,var(--border))]"
      aria-hidden
    />
  );
}

function IconBtn({
  title,
  active,
  danger,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-none text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--foreground)] ${
        active
          ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
          : danger
            ? "hover:text-[var(--down)]"
            : ""
      }`}
    >
      {children}
    </button>
  );
}

function SizeChip({
  label,
  active,
  onClick,
  ariaLabel,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={ariaLabel}
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-7 min-w-7 items-center justify-center rounded-none px-1 text-[10px] tabular-nums ${
        active
          ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
          : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
      }`}
    >
      {label}
    </button>
  );
}

/** Floating style chrome for a selected user drawing. */
export function ChartDrawingStyleBar({
  selection,
  onChange,
  onDelete,
}: Props) {
  const t = useTranslations("symbol");
  const isText = selection.kind === "text";

  return createPortal(
    <div
      role="toolbar"
      aria-label={t("drawStyleBar")}
      className="qt-portal-shell fixed z-[94] flex max-w-[min(96vw,32rem)] items-center gap-0.5 overflow-x-auto rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-1 py-0.5 shadow-lg qt-scroll"
      style={{
        top: Math.max(8, selection.top - 40),
        left: Math.max(8, selection.left),
        transform: "translateX(-50%)",
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
    >
      <div className="flex items-center gap-0.5 px-0.5">
        {DRAWING_STYLE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            title={t("drawStyleColor")}
            aria-label={t("drawStyleColor")}
            aria-pressed={selection.color.toLowerCase() === c.toLowerCase()}
            onClick={() => onChange({ color: c })}
            className={`h-5 w-5 rounded-none border ${
              selection.color.toLowerCase() === c.toLowerCase()
                ? "border-[var(--foreground)]"
                : "border-transparent"
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>

      <Divider />

      {isText ? (
        <div className="flex items-center gap-0.5 px-0.5">
          {DRAWING_TEXT_SIZES.map((s) => (
            <SizeChip
              key={s}
              label={`${s}`}
              active={selection.textSize === s}
              ariaLabel={t("drawStyleTextSize", { px: s })}
              onClick={() => onChange({ textSize: s })}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-0.5 px-0.5">
            {DRAWING_LINE_WIDTHS.map((w) => (
              <SizeChip
                key={w}
                label={`${w}`}
                active={selection.size === w}
                ariaLabel={t("drawStyleWidth", { px: w })}
                onClick={() => onChange({ size: w })}
              />
            ))}
          </div>
          <Divider />
          {(["solid", "dashed"] as DrawingLineStyle[]).map((style) => (
            <IconBtn
              key={style}
              title={
                style === "solid" ? t("drawStyleSolid") : t("drawStyleDashed")
              }
              active={selection.lineStyle === style}
              onClick={() => onChange({ lineStyle: style })}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
                <line
                  x1="2"
                  y1="8"
                  x2="14"
                  y2="8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray={style === "dashed" ? "2.5 2" : undefined}
                />
              </svg>
            </IconBtn>
          ))}
        </>
      )}

      <Divider />

      <IconBtn
        title={selection.lock ? t("drawStyleUnlock") : t("drawStyleLock")}
        active={selection.lock}
        onClick={() => onChange({ lock: !selection.lock })}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
          {selection.lock ? (
            <>
              <rect
                x="3.5"
                y="7"
                width="9"
                height="7"
                rx="1"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path
                d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </>
          ) : (
            <>
              <rect
                x="3.5"
                y="7"
                width="9"
                height="7"
                rx="1"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path
                d="M5.5 7V5.2a2.5 2.5 0 0 1 4.8-.8"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </>
          )}
        </svg>
      </IconBtn>

      <IconBtn title={t("drawStyleDelete")} danger onClick={onDelete}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
          <path
            d="M3.5 4.5h9M6 4.5V3.5h4v1M5.5 4.5l.5 8h4l.5-8"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </IconBtn>
    </div>,
    document.body,
  );
}
