"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "next-intl";
import { WorkbenchGuideSectionBody } from "@/components/guide/workbench-guide-body";
import { loadWorkbenchGuideCopy } from "@/components/guide/workbench-guide-content";
import type {
  WorkbenchGuideCopy,
  WorkbenchGuideSectionId,
} from "@/components/guide/workbench-guide-types";

type Props = {
  open: boolean;
  onClose: () => void;
};

/** Dedicated feature handbook — not Settings → About. */
export function WorkbenchGuideModal({ open, onClose }: Props) {
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);
  const [copy, setCopy] = useState<WorkbenchGuideCopy | null>(null);
  const [sectionId, setSectionId] = useState<WorkbenchGuideSectionId>("overview");
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadWorkbenchGuideCopy(locale).then((next) => {
      if (cancelled) return;
      setCopy(next);
      setSectionId(next.sections[0]?.id ?? "overview");
    });
    return () => {
      cancelled = true;
    };
  }, [open, locale]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [sectionId]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const closeLabel = copy?.close ?? "Close";
  const active = copy
    ? (copy.sections.find((s) => s.id === sectionId) ?? copy.sections[0]!)
    : null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        aria-label={closeLabel}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="workbench-guide-title"
        className="settings-ui relative z-10 flex h-[min(88dvh,42rem)] w-full max-w-[54rem] flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_24px_80px_rgba(15,23,42,0.28)]"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--aw-hairline,var(--border))] px-5 py-3">
          <div className="min-w-0">
            <h2
              id="workbench-guide-title"
              className="text-[16px] font-semibold tracking-tight text-[var(--foreground)]"
            >
              {copy?.title ?? "…"}
            </h2>
            {copy ? (
              <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">
                {copy.subtitle}
              </p>
            ) : (
              <p className="mt-0.5 h-3 w-48 animate-pulse rounded-none bg-[var(--aw-parchment,var(--surface-2))]" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)]"
            aria-label={closeLabel}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="flex min-h-0 flex-1">
          <nav
            className="flex w-[8.5rem] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/60 p-2 qt-scroll sm:w-[10.5rem]"
            aria-label={copy?.title}
          >
            {copy
              ? copy.sections.map((s) => {
                  const isActive = active?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSectionId(s.id)}
                      className={`relative rounded-none px-2.5 py-2 text-left text-[13px] transition ${
                        isActive
                          ? "bg-[var(--panel)] font-semibold text-[var(--foreground)] shadow-sm"
                          : "text-[var(--muted)] hover:bg-[var(--panel)]/70 hover:text-[var(--foreground)]"
                      }`}
                    >
                      {isActive ? (
                        <span className="absolute inset-y-1.5 left-0 w-[3px] bg-[var(--brand)]" />
                      ) : null}
                      <span className="truncate">{s.nav}</span>
                    </button>
                  );
                })
              : Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={i}
                    className="mx-1 my-1 h-8 animate-pulse rounded-none bg-[var(--panel)]/80"
                    aria-hidden
                  />
                ))}
          </nav>

          <div
            ref={bodyRef}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 qt-scroll sm:px-6"
          >
            {active ? (
              <WorkbenchGuideSectionBody section={active} />
            ) : (
              <div className="space-y-3" aria-busy>
                <div className="h-5 w-2/3 animate-pulse bg-[var(--aw-parchment,var(--surface-2))]" />
                <div className="h-3 w-full animate-pulse bg-[var(--aw-parchment,var(--surface-2))]" />
                <div className="h-3 w-5/6 animate-pulse bg-[var(--aw-parchment,var(--surface-2))]" />
                <div className="h-28 animate-pulse border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/50" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
