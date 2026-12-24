"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import {
  DRAWING_FILL_COLORS,
  DRAWING_LINE_WIDTHS,
  DRAWING_STYLE_COLORS,
  DRAWING_TEXT_SIZES,
  type DrawingSelection,
  type DrawingLineStyle,
  type DrawingStylePatch,
} from "@/components/charts/drawing/chart-user-drawing";
import { ChartDrawingColorMenu } from "@/components/charts/drawing/chart-drawing-color-menu";
import { markDrawingChromePointer } from "@/components/charts/drawing/drawing-chrome-focus";

type Props = {
  selection: DrawingSelection;
  onChange: (patch: DrawingStylePatch) => void;
  onDelete: () => void;
  /** Re-open inline text editor for annotation overlays. */
  onEditText?: () => void;
};

type Pos = { left: number; top: number };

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
      className={`inline-flex h-8 w-8 items-center justify-center rounded-none text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--foreground)] ${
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
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-none px-1.5 text-[12px] tabular-nums ${
        active
          ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
          : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
      }`}
    >
      {label}
    </button>
  );
}

function clampBarPos(left: number, top: number, w: number, h: number): Pos {
  const maxL = Math.max(8, window.innerWidth - w - 8);
  const maxT = Math.max(8, window.innerHeight - h - 8);
  return {
    left: Math.min(maxL, Math.max(8, left)),
    top: Math.min(maxT, Math.max(8, top)),
  };
}

/** Floating style chrome for a selected user drawing — grip to drag. */
export function ChartDrawingStyleBar({
  selection,
  onChange,
  onDelete,
  onEditText,
}: Props) {
  const t = useTranslations("symbol");
  const isText = selection.kind === "text";
  const rootRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [dragging, setDragging] = useState(false);
  const posRef = useRef<Pos | null>(null);
  posRef.current = pos;

  // New selection → snap back under the figure.
  useEffect(() => {
    setPos(null);
  }, [selection.id]);

  function onGripPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    markDrawingChromePointer();
    e.preventDefault();
    e.stopPropagation();
    const el = rootRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const origin = posRef.current ?? { left: rect.left, top: rect.top };
    if (!posRef.current) setPos(origin);

    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    setDragging(true);
    el.setPointerCapture(e.pointerId);

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";

    const onMove = (ev: PointerEvent) => {
      setPos(
        clampBarPos(
          ev.clientX - offsetX,
          ev.clientY - offsetY,
          rect.width,
          rect.height,
        ),
      );
    };

    const onUp = (ev: PointerEvent) => {
      setPos(
        clampBarPos(
          ev.clientX - offsetX,
          ev.clientY - offsetY,
          rect.width,
          rect.height,
        ),
      );
      setDragging(false);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      try {
        el.releasePointerCapture(ev.pointerId);
      } catch {
        /* already released */
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  const style: CSSProperties = pos
    ? { top: pos.top, left: pos.left, transform: "none" }
    : {
        top: Math.max(8, selection.top - 40),
        left: Math.max(8, selection.left),
        transform: "translateX(-50%)",
      };

  return createPortal(
    <div
      ref={rootRef}
      role="toolbar"
      data-tour="tutorial-draw-style"
      data-drawing-style-bar=""
      data-dragging={dragging ? "true" : undefined}
      aria-label={t("drawStyleBar")}
      className="qt-portal-shell fixed z-[94] flex touch-none items-center gap-1 rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-1 py-1 shadow-lg"
      style={style}
      onMouseDown={(e) => {
        markDrawingChromePointer();
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerDown={(e) => {
        // Buttons / grip handle their own pointer; chrome swallows the rest.
        if ((e.target as HTMLElement | null)?.closest("button")) return;
        markDrawingChromePointer();
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button
        type="button"
        title={t("drawStyleDrag")}
        aria-label={t("drawStyleDrag")}
        onPointerDown={onGripPointerDown}
        className={`inline-flex h-8 w-6 shrink-0 cursor-grab items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)] ${
          dragging ? "cursor-grabbing" : ""
        }`}
      >
        <svg viewBox="0 0 10 16" className="h-4 w-3" aria-hidden>
          <circle cx="3" cy="3" r="1.1" fill="currentColor" />
          <circle cx="7" cy="3" r="1.1" fill="currentColor" />
          <circle cx="3" cy="8" r="1.1" fill="currentColor" />
          <circle cx="7" cy="8" r="1.1" fill="currentColor" />
          <circle cx="3" cy="13" r="1.1" fill="currentColor" />
          <circle cx="7" cy="13" r="1.1" fill="currentColor" />
        </svg>
      </button>

      <ChartDrawingColorMenu
        key={`${selection.id}-stroke`}
        label={
          selection.hasFill ? t("drawStyleStroke") : t("drawStyleColor")
        }
        value={selection.color}
        colors={DRAWING_STYLE_COLORS}
        swatch="stroke"
        onChange={(color) => onChange({ color })}
      />

      {selection.hasFill ? (
        <>
          <Divider />
          <ChartDrawingColorMenu
            key={`${selection.id}-fill`}
            label={t("drawStyleFill")}
            value={selection.fillColor}
            colors={DRAWING_FILL_COLORS}
            swatch="fill"
            onChange={(fillColor) => onChange({ fillColor })}
          />
        </>
      ) : null}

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
          {(["solid", "dashed"] as DrawingLineStyle[]).map((lineStyle) => (
            <IconBtn
              key={lineStyle}
              title={
                lineStyle === "solid"
                  ? t("drawStyleSolid")
                  : t("drawStyleDashed")
              }
              active={selection.lineStyle === lineStyle}
              onClick={() => onChange({ lineStyle })}
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
                <line
                  x1="2"
                  y1="8"
                  x2="14"
                  y2="8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeDasharray={
                    lineStyle === "dashed" ? "2.5 2" : undefined
                  }
                />
              </svg>
            </IconBtn>
          ))}
        </>
      )}

      <Divider />

      {isText && onEditText ? (
        <IconBtn title={t("drawStyleEditText")} onClick={onEditText}>
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden
          >
            <path d="M3 12.5l1.2-4.2L11.8 1.7l2.5 2.5-7.6 7.6L3 12.5z" />
            <path d="M10.2 3.3l2.5 2.5" />
          </svg>
        </IconBtn>
      ) : null}

      <IconBtn
        title={selection.lock ? t("drawStyleUnlock") : t("drawStyleLock")}
        active={selection.lock}
        onClick={() => onChange({ lock: !selection.lock })}
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden>
          {selection.lock ? (
            <>
              <rect
                x="3.5"
                y="7"
                width="9"
                height="7"
                rx="1"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7"
                stroke="currentColor"
                strokeWidth="1.5"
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
                strokeWidth="1.5"
              />
              <path
                d="M5.5 7V5.2a2.5 2.5 0 0 1 4.8-.8"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </>
          )}
        </svg>
      </IconBtn>

      <IconBtn title={t("drawStyleDelete")} danger onClick={onDelete}>
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden>
          <path
            d="M3.5 4.5h9M6 4.5V3.5h4v1M5.5 4.5l.5 8h4l.5-8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </IconBtn>
    </div>,
    document.body,
  );
}
