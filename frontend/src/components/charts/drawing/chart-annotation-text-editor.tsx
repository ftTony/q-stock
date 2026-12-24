"use client";

import { useEffect, useRef, useState, type FocusEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { AnnotationEditSession } from "@/components/charts/drawing/chart-user-drawing";
import { shouldSuppressAnnotateBlur } from "@/components/charts/drawing/drawing-chrome-focus";

type Props = {
  session: AnnotationEditSession;
  onCommit: (text: string) => void;
  onCancel: () => void;
};

function isDrawingChromeTarget(node: EventTarget | null): boolean {
  if (!(node instanceof Element)) return false;
  return Boolean(
    node.closest("[data-drawing-style-bar]") ||
      node.closest("[data-annotation-text-editor]"),
  );
}

/** Inline text field after placing / double-clicking a simpleAnnotation. */
export function ChartAnnotationTextEditor({
  session,
  onCommit,
  onCancel,
}: Props) {
  const t = useTranslations("symbol");
  const [value, setValue] = useState(session.text);
  const inputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    setValue(session.text);
  }, [session.id, session.text]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [session.id]);

  function commitIfReady(nextFocus: EventTarget | null) {
    // Style-bar clicks must not close the editor mid-edit.
    if (shouldSuppressAnnotateBlur()) return;
    if (isDrawingChromeTarget(nextFocus)) return;
    if (
      typeof document !== "undefined" &&
      isDrawingChromeTarget(document.activeElement)
    ) {
      return;
    }
    onCommit(valueRef.current.trim());
  }

  function onBlur(e: FocusEvent<HTMLInputElement>) {
    // Defer: style-bar pointerdown may run in the same turn with relatedTarget=null.
    window.setTimeout(() => commitIfReady(e.relatedTarget), 0);
  }

  return createPortal(
    <div
      data-annotation-text-editor=""
      className="qt-portal-shell fixed z-[95]"
      style={{
        top: Math.max(8, session.top),
        left: Math.max(8, session.left),
        transform: "translate(-50%, -100%)",
      }}
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={t("drawTextPlaceholder")}
        aria-label={t("drawText")}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onCommit(value.trim());
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
        onBlur={onBlur}
        className="qt-input h-8 min-w-[10rem] max-w-[16rem] rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-2 text-[12px] text-[var(--foreground)] shadow-md"
      />
    </div>,
    document.body,
  );
}
