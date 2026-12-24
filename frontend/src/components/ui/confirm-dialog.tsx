"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Spinner, SubmitButton } from "@/components/ui/submit-button";

type Props = {
  open: boolean;
  title: string;
  description?: string;
  /** Structured content (e.g. order details) rendered between copy and actions. */
  details?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  /** Destructive confirm (delete). */
  tone?: "default" | "danger";
  /** Optional CSS color for a thin top accent bar (e.g. trade side). */
  accentBar?: string;
  /** Optional CSS color for the confirm button (e.g. trade side). */
  confirmColor?: string;
  /** Left-aligned footer slot (e.g. “don’t show again”). Only for the default actions row. */
  footerStart?: ReactNode;
  /** Title-row dismiss control (same as cancel). */
  showClose?: boolean;
  /** Wider panel for longer copy (e.g. layout close confirm). */
  size?: "sm" | "md";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** App-chrome confirm — replaces window.confirm for in-product flows. */
export function ConfirmDialog({
  open,
  title,
  description,
  details,
  cancelLabel,
  confirmLabel,
  tone = "default",
  accentBar,
  confirmColor,
  footerStart,
  showClose = false,
  size = "sm",
  busy = false,
  onCancel,
  onConfirm,
}: Props) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  // Use --danger (not --down): CN/US change colors swap green/red meaning.
  const confirmFill =
    confirmColor ??
    (tone === "danger" ? "var(--danger)" : "var(--brand)");

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 appearance-none border-0 bg-black/45"
        aria-label={cancelLabel}
        disabled={busy}
        onClick={onCancel}
      />
      <div
        role="alertdialog"
        aria-modal
        aria-labelledby="confirm-dialog-title"
        aria-describedby={description ? "confirm-dialog-desc" : undefined}
        className={`relative z-10 w-full overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_12px_40px_rgba(15,23,42,0.2)] ${
          size === "md" ? "max-w-md" : "max-w-sm"
        }`}
      >
        {accentBar ? (
          <div className="h-0.5 w-full" style={{ background: accentBar }} />
        ) : null}

        {showClose ? (
          <div className="flex items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-4 py-2 pl-5">
            <h2
              id="confirm-dialog-title"
              className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-tight text-[var(--foreground)]"
            >
              {title}
            </h2>
            <button
              type="button"
              aria-label={cancelLabel}
              disabled={busy}
              onClick={onCancel}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--muted)] transition hover:bg-black/[0.04] hover:text-[var(--foreground)] disabled:opacity-50"
            >
              <svg
                className="h-3.5 w-3.5"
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
          </div>
        ) : null}

        <div
          className={
            showClose
              ? "px-5 py-5"
              : details
                ? "px-5 pt-4 pb-3"
                : "px-5 pb-4 pt-5"
          }
        >
          {!showClose ? (
            <h2
              id="confirm-dialog-title"
              className="text-[16px] font-semibold tracking-tight text-[var(--foreground)]"
            >
              {title}
            </h2>
          ) : null}
          {description ? (
            <p
              id="confirm-dialog-desc"
              className={`text-[13px] leading-[1.6] text-[var(--foreground)]/80 ${
                showClose ? "" : "mt-1.5"
              }`}
            >
              {description}
            </p>
          ) : null}
        </div>

        {details ? (
          <div className="border-t border-[var(--aw-hairline,var(--border))]">
            {details}
          </div>
        ) : null}

        {details ? (
          <div className="grid grid-cols-2 border-t border-[var(--aw-hairline,var(--border))]">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="appearance-none h-11 bg-transparent text-[13px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-60"
              style={{
                border: "none",
                borderRight: "1px solid var(--aw-hairline, var(--border))",
              }}
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              aria-busy={busy || undefined}
              onClick={onConfirm}
              className="appearance-none inline-flex h-11 items-center justify-center gap-2 text-[13px] font-semibold text-white transition-[filter] hover:brightness-110 disabled:opacity-60"
              style={{ border: "none", background: confirmFill }}
            >
              {busy ? <Spinner /> : null}
              {confirmLabel}
            </button>
          </div>
        ) : (
          <div
            className={`flex items-center gap-2 border-t border-[var(--aw-hairline,var(--border))] px-5 py-2.5 ${
              footerStart ? "" : "justify-end"
            }`}
          >
            {footerStart ? (
              <div className="mr-auto min-w-0 shrink">{footerStart}</div>
            ) : null}
            <button
              type="button"
              className="qt-btn qt-btn-ghost h-8 !rounded-none px-3.5 text-[13px] font-medium"
              disabled={busy}
              onClick={onCancel}
            >
              {cancelLabel}
            </button>
            <SubmitButton
              type="button"
              loading={busy}
              className={
                tone === "danger" || confirmColor
                  ? "inline-flex h-8 min-w-[5.5rem] items-center justify-center !rounded-none px-3.5 text-[13px] font-semibold text-white hover:brightness-110 disabled:opacity-60"
                  : "qt-btn qt-btn-primary h-8 !rounded-none px-3.5 text-[13px] font-semibold"
              }
              style={
                confirmColor
                  ? { background: confirmColor }
                  : tone === "danger"
                    ? {
                        background:
                          "color-mix(in srgb, var(--danger) 72%, #9f1239)",
                      }
                    : undefined
              }
              onClick={onConfirm}
            >
              {confirmLabel}
            </SubmitButton>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
