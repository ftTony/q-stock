"use client";

import { useTranslations } from "next-intl";

type Props = {
  magnet: boolean;
  continuous: boolean;
  onMagnetChange: (next: boolean) => void;
  onContinuousChange: (next: boolean) => void;
};

function toolBtnClass(active: boolean) {
  return `flex h-8 w-8 items-center justify-center rounded-none border transition ${
    active
      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
      : "border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--foreground)]"
  }`;
}

function MagnetIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 15V8a6 6 0 0 1 12 0v7" />
      <path d="M6 15h3v3H6zM15 15h3v3h-3z" />
    </svg>
  );
}

function ContinuousIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 12h6" />
      <path d="M14 12h6" />
      <circle cx="12" cy="12" r="2" />
      <path d="M17 9l3 3-3 3" />
    </svg>
  );
}

/** Magnet + continuous-draw toggles for the left drawing strip. */
export function ChartDrawingModeToggles({
  magnet,
  continuous,
  onMagnetChange,
  onContinuousChange,
}: Props) {
  const t = useTranslations("symbol");
  return (
    <>
      <button
        type="button"
        title={t("drawMagnet")}
        aria-label={t("drawMagnet")}
        aria-pressed={magnet}
        onClick={() => onMagnetChange(!magnet)}
        className={toolBtnClass(magnet)}
      >
        <MagnetIcon />
      </button>
      <button
        type="button"
        title={t("drawContinuous")}
        aria-label={t("drawContinuous")}
        aria-pressed={continuous}
        onClick={() => onContinuousChange(!continuous)}
        className={toolBtnClass(continuous)}
      >
        <ContinuousIcon />
      </button>
    </>
  );
}
