/** Shared spotlight visuals — readable in both light and dark themes. */

/** Dim the page; pure black so it still reads on dark navy UI. */
export const SPOTLIGHT_SCRIM = "rgba(0, 0, 0, 0.78)";
/** Softer scrim for the tutorial guide: the just-opened tool stays readable. */
export const SPOTLIGHT_SCRIM_SOFT = "rgba(0, 0, 0, 0.52)";

/** Hole cutout + brand halo (box-shadow spreads past the element). */
export function spotlightHoleShadow(scrim: string = SPOTLIGHT_SCRIM): string {
  return [
    "0 0 0 2px var(--brand)",
    "0 0 0 7px color-mix(in srgb, var(--brand) 40%, transparent)",
    `0 0 0 9999px ${scrim}`,
  ].join(", ");
}

/**
 * Outline-only highlight for a modal 「动手试试」 already opened. No 9999px
 * scrim: the modal stays bright and clickable while the brand ring marks it.
 */
export function spotlightOutlineShadow(): string {
  return [
    "0 0 0 2px var(--brand)",
    "0 0 0 7px color-mix(in srgb, var(--brand) 40%, transparent)",
  ].join(", ");
}

/**
 * Global onboarding tour: a light elevated surface so it stays clear on dark
 * UI (same pattern as most product tours over a scrim).
 */
export const spotlightTipClassName =
  "absolute z-[91] qt-portal-shell border-2 border-[var(--brand)] " +
  "bg-[#f4f7fb] p-3.5 text-[#0b1220] " +
  "shadow-[0_18px_50px_rgba(0,0,0,0.65)]";

export const spotlightTipMutedClassName = "text-[#5b6b82]";
export const spotlightTipTitleClassName =
  "mt-1 text-[14px] font-semibold text-[#0b1220]";
export const spotlightTipBodyClassName =
  "mt-1 text-[12px] leading-relaxed text-[#5b6b82]";
export const spotlightTipDismissClassName =
  "text-[12px] text-[#5b6b82] hover:text-[#0b1220]";

/**
 * Symbol-page tutorial guide: theme tokens instead of hard-coded light
 * surfaces, 1px hairline and the shell radius so it matches the `aw`
 * workbench in both light and dark mode.
 */
export const spotlightAwTipClassName =
  "absolute z-[91] qt-portal-shell rounded-[var(--radius-control)] " +
  "border border-[var(--border)] bg-[var(--panel)] p-3.5 " +
  "text-[var(--foreground)] shadow-[0_14px_40px_rgba(0,0,0,0.32)]";

export const spotlightAwTipMutedClassName = "text-[var(--muted)]";
export const spotlightAwTipTitleClassName =
  "mt-1 text-[14px] font-semibold text-[var(--foreground)]";
export const spotlightAwTipBodyClassName =
  "mt-1 text-[12px] leading-relaxed text-[var(--muted)]";
export const spotlightAwTipDismissClassName =
  "text-[12px] text-[var(--muted)] hover:text-[var(--foreground)]";
