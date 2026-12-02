"use client";

type Props = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name when the visible label is outside the control. */
  "aria-label"?: string;
  className?: string;
  disabled?: boolean;
};

/** Track / thumb — keep in sync with `button.qt-switch` in globals.css. */
const TRACK = { width: 36, height: 20 } as const;
const THUMB = { width: 16, height: 16, inset: 2 } as const;
const THUMB_ON_LEFT = TRACK.width - THUMB.width - THUMB.inset;

/**
 * Shared terminal switch — fixed 36×20 track / 16×16 thumb.
 * Inline sizes beat portal / settings-ui / aw button rules so every surface matches.
 */
export function QtSwitch({
  checked,
  onChange,
  "aria-label": ariaLabel,
  className = "",
  disabled = false,
}: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`qt-switch ${checked ? "is-on" : ""} ${className}`.trim()}
      style={{
        width: TRACK.width,
        height: TRACK.height,
        minWidth: TRACK.width,
        maxWidth: TRACK.width,
        minHeight: TRACK.height,
        maxHeight: TRACK.height,
      }}
    >
      <span
        className="qt-switch-thumb"
        aria-hidden
        style={{
          width: THUMB.width,
          height: THUMB.height,
          top: THUMB.inset,
          left: checked ? THUMB_ON_LEFT : THUMB.inset,
        }}
      />
    </button>
  );
}
