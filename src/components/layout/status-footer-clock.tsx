"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useMounted } from "@/hooks/use-mounted";
import { useQuoteSocketStatus } from "@/hooks/use-quote-socket-status";
import { MARKET_TIME_ZONES } from "@/lib/format-number";

const MODE_KEY = "qstock.statusClockMode.v1";
const EASTERN_TZ = MARKET_TIME_ZONES.stock;

type ClockMode = "eastern" | "local";

function readMode(): ClockMode {
  if (typeof window === "undefined") return "eastern";
  try {
    return window.localStorage.getItem(MODE_KEY) === "local"
      ? "local"
      : "eastern";
  } catch {
    return "eastern";
  }
}

function formatClock(now: Date, mode: ClockMode): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    ...(mode === "eastern" ? { timeZone: EASTERN_TZ } : {}),
  });
  const parts = formatter.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("month")}/${part("day")}/${part("year")} ${part("hour")}:${part("minute")}:${part("second")}`;
}

function WifiIcon({ connected }: { connected: boolean }) {
  return (
    <svg
      className={`h-3.5 w-3.5 shrink-0 ${
        connected ? "text-[var(--brand)]" : "text-[var(--muted)]"
      }`}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden
    >
      <circle cx="8" cy="12.5" r="1.15" />
      <path d="M4.6 9.4a4.8 4.8 0 0 1 6.8 0l-.9.9a3.5 3.5 0 0 0-5 0l-.9-.9z" />
      <path d="M2.4 7.2a7.6 7.6 0 0 1 11.2 0l-.9.9a6.3 6.3 0 0 0-9.4 0l-.9-.9z" />
      <path d="M.6 5a10.4 10.4 0 0 1 14.8 0l-.9.9a9.1 9.1 0 0 0-13 0L.6 5z" />
    </svg>
  );
}

/**
 * Footer clock: quote-ws glyph + Eastern/local wall clock.
 * Click the time to toggle; preference persists in localStorage.
 */
export function StatusFooterClock({ className = "" }: { className?: string }) {
  const t = useTranslations("common");
  const ready = useMounted();
  const { enabled, connected } = useQuoteSocketStatus();
  const [mode, setMode] = useState<ClockMode>("eastern");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setMode(readMode());
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(id);
  }, []);

  const toggle = useCallback(() => {
    setMode((prev) => {
      const next: ClockMode = prev === "eastern" ? "local" : "eastern";
      try {
        window.localStorage.setItem(MODE_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const zoneLabel =
    mode === "eastern" ? t("statusClockEastern") : t("statusClockLocal");
  const stamp = ready ? formatClock(now, mode) : "—";
  const linkTitle =
    mode === "eastern"
      ? t("statusClockSwitchLocal")
      : t("statusClockSwitchEastern");
  const wifiTitle = !enabled
    ? t("statusClockWsOff")
    : connected
      ? t("statusClockWsOn")
      : t("statusClockWsConnecting");

  return (
    <div
      className={`inline-flex min-w-0 shrink-0 items-center gap-1.5 text-[12px] leading-none tracking-[-0.08px] text-[var(--muted)] ${className}`}
    >
      <span
        className="hidden h-3 w-px shrink-0 bg-[var(--border)] sm:block"
        aria-hidden
      />
      <span title={wifiTitle} className="inline-flex items-center" role="status">
        <WifiIcon connected={enabled && connected} />
      </span>
      <button
        type="button"
        onClick={toggle}
        title={linkTitle}
        aria-label={`${zoneLabel} ${stamp}. ${linkTitle}`}
        className="inline-flex min-w-0 max-w-[14rem] items-center truncate rounded-none px-0.5 text-left font-medium text-[var(--foreground)]/80 transition hover:text-[var(--foreground)] hover:underline hover:decoration-[var(--border)] hover:underline-offset-2"
      >
        <span className="truncate">
          {zoneLabel} {stamp}
        </span>
      </button>
    </div>
  );
}
