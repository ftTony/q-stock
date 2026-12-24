"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { DESK_PRESET_META } from "@/lib/desk/presets";
import type { DeskPresetId } from "@/lib/desk/types";
import { DESK_LAYOUT_CAP } from "@/lib/desk/limits";

type Props = {
  open: boolean;
  atCap: boolean;
  onClose: () => void;
  onPick: (presetId: DeskPresetId) => void;
};

function PresetThumb({ id }: { id: DeskPresetId }) {
  if (id === "blank") {
    return (
      <div className="flex h-24 items-center justify-center border border-dashed border-[var(--border)] bg-[var(--background)] text-[11px] text-[var(--muted)]">
        ···
      </div>
    );
  }
  if (id === "securities") {
    return (
      <div className="grid h-24 grid-cols-3 gap-0.5 border border-[var(--border)] bg-[var(--background)] p-1">
        <div className="col-span-2 rounded-none bg-[color-mix(in_srgb,var(--brand-focus)_18%,transparent)]" />
        <div className="rounded-none bg-[color-mix(in_srgb,var(--muted)_22%,transparent)]" />
      </div>
    );
  }
  return (
    <div className="grid h-24 grid-cols-2 grid-rows-2 gap-0.5 border border-[var(--border)] bg-[var(--background)] p-1">
      <div className="bg-[color-mix(in_srgb,var(--brand-focus)_16%,transparent)]" />
      <div className="bg-[color-mix(in_srgb,var(--up,#16a34a)_16%,transparent)]" />
      <div className="bg-[color-mix(in_srgb,var(--down,#dc2626)_14%,transparent)]" />
      <div className="bg-[color-mix(in_srgb,var(--muted)_20%,transparent)]" />
    </div>
  );
}

export function DeskLayoutGallery({ open, atCap, onClose, onPick }: Props) {
  const t = useTranslations("desk");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        aria-label={t("close")}
        className="absolute inset-0 bg-black/45"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="desk-layout-gallery-title"
        className="relative z-[1] flex max-h-[min(86dvh,720px)] w-full max-w-3xl flex-col border border-[var(--border)] bg-[var(--panel)] shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-2.5">
          <h2
            id="desk-layout-gallery-title"
            className="text-[14px] font-semibold tracking-[-0.2px]"
          >
            {t("galleryTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[var(--muted)] transition hover:bg-black/[0.04] hover:text-[var(--foreground)]"
            aria-label={t("close")}
            title={t("close")}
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
        </div>
        {atCap ? (
          <p className="border-b border-[var(--border)] px-4 py-2 text-[12px] text-[var(--muted)]">
            {t("layoutCap", { cap: DESK_LAYOUT_CAP })}
          </p>
        ) : null}
        <div className="qt-scroll grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2">
          {DESK_PRESET_META.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={atCap}
              onClick={() => onPick(preset.id)}
              className="flex flex-col gap-2 border border-[var(--border)] p-2.5 text-left transition hover:border-[var(--foreground)]/35 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PresetThumb id={preset.id} />
              <div>
                <div className="text-[13px] font-semibold leading-tight">
                  {t(preset.nameKey)}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[var(--muted)]">
                  {t(preset.descKey)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
