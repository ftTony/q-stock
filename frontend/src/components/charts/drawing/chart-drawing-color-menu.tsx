"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { markDrawingChromePointer } from "@/components/charts/drawing/drawing-chrome-focus";

type Props = {
  label: string;
  value: string;
  colors: readonly string[];
  onChange: (color: string) => void;
  /** Optional leading mark (stroke ring / fill square). */
  swatch?: "stroke" | "fill";
};

function Chevron({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden
    >
      <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SwatchPreview({
  color,
  kind,
}: {
  color: string;
  kind: "stroke" | "fill";
}) {
  if (kind === "stroke") {
    return (
      <span
        className="box-border h-4 w-4 shrink-0 rounded-none border-[2.5px] bg-transparent"
        style={{ borderColor: color }}
        aria-hidden
      />
    );
  }
  return (
    <span
      className="h-4 w-4 shrink-0 rounded-none border border-[var(--border)]"
      style={{ backgroundColor: color }}
      aria-hidden
    />
  );
}

/** Compact color entry — click opens a swatch popover (TV-style). */
export function ChartDrawingColorMenu({
  label,
  value,
  colors,
  onChange,
  swatch = "fill",
}: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) {
      setPos(null);
      return;
    }
    function place() {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = 168;
      const left = Math.min(
        Math.max(8, r.left),
        Math.max(8, window.innerWidth - width - 8),
      );
      setPos({ top: r.bottom + 6, left });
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
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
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

  const menu: ReactNode =
    open && pos
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={label}
            data-drawing-color-menu=""
            style={{ top: pos.top, left: pos.left }}
            className="qt-portal-shell fixed z-[96] grid w-[10.5rem] grid-cols-4 gap-1.5 rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] p-2 shadow-lg"
            onMouseDown={(e) => {
              markDrawingChromePointer();
              e.preventDefault();
              e.stopPropagation();
            }}
            onPointerDown={(e) => {
              markDrawingChromePointer();
              e.stopPropagation();
            }}
          >
            {colors.map((c) => {
              const active = value.toLowerCase() === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  role="option"
                  aria-selected={active}
                  title={c}
                  aria-label={c}
                  onClick={() => {
                    onChange(c);
                    setOpen(false);
                  }}
                  className={`h-7 w-7 rounded-none border ${
                    active
                      ? "border-[var(--foreground)]"
                      : "border-[var(--border)] hover:border-[var(--foreground)]"
                  }`}
                  style={{ backgroundColor: c }}
                />
              );
            })}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative flex items-center">
      <button
        ref={btnRef}
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          markDrawingChromePointer();
          setOpen((v) => !v);
        }}
        className={`inline-flex h-8 items-center gap-1.5 rounded-none px-2 text-[12px] tabular-nums text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--foreground)] ${
          open ? "bg-[var(--surface-2)] text-[var(--foreground)]" : ""
        }`}
      >
        <SwatchPreview color={value} kind={swatch} />
        <span className="whitespace-nowrap">{label}</span>
        <Chevron className="h-3 w-3 opacity-70" />
      </button>
      {menu}
    </div>
  );
}
