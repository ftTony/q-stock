"use client";

import { useEffect, useRef, useState } from "react";
import { TRADE_PIN_LENGTH } from "@/lib/trading/trade-password";

/**
 * 6-cell PIN field. Borders live on each small cell only — never a group ring.
 * Progress = dots; next empty cell gets a 1px brand border as caret.
 */
export function PinBoxes({
  value,
  onChange,
  disabled = false,
  error = false,
  autoFocus = false,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  ariaLabel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!autoFocus) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [autoFocus]);

  const cells = Array.from(
    { length: TRADE_PIN_LENGTH },
    (_, i) => value[i] ?? "",
  );
  const caretIndex =
    focused && !disabled && value.length < TRADE_PIN_LENGTH
      ? value.length
      : -1;

  return (
    <div className="relative" onClick={() => inputRef.current?.focus()}>
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {cells.map((ch, i) => {
          const isCaret = i === caretIndex;
          const border = error
            ? "border-[var(--danger)]"
            : isCaret
              ? "border-[var(--brand-focus)]"
              : "border-[var(--border)]";
          return (
            <div
              key={i}
              className={`flex h-11 items-center justify-center border bg-[var(--input)] text-[18px] font-semibold leading-none text-[var(--foreground)] transition-colors ${border}`}
            >
              {ch ? "•" : null}
            </div>
          );
        })}
      </div>
      <input
        ref={inputRef}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="[0-9]*"
        maxLength={TRADE_PIN_LENGTH}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={error || undefined}
        onChange={(e) =>
          onChange(e.target.value.replace(/\D/g, "").slice(0, TRADE_PIN_LENGTH))
        }
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 outline-none focus:outline-none focus-visible:outline-none"
        style={{ caretColor: "transparent" }}
      />
    </div>
  );
}
