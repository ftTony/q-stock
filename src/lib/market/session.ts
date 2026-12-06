/** Equity regular-session helpers (no holiday calendar — weekends + clock only). */

import type { AssetType } from "@/lib/types";

export type EquitySession = {
  usOpen: boolean;
  hkOpen: boolean;
  cnOpen: boolean;
  /** At least one equity market in regular session. */
  anyOpen: boolean;
};

export type VenueSessionStatus =
  | { kind: "open"; phase: "regular" | "pre" | "post" | "overnight" }
  | { kind: "closed"; reason: "weekend" | "holiday" | "lunch" | "outside_hours" }
  | { kind: "early_close"; closeMinutes: number }
  | { kind: "unknown" };

const US_HOLIDAYS_2026 = new Set([
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-09-07",
  "2026-11-27",
  "2026-12-25",
]);

const US_EARLY_CLOSES_2026 = new Map([
  ["2026-07-03", 13 * 60],
  ["2026-11-26", 13 * 60],
]);

const US_HOLIDAYS_2027 = new Set([
  "2027-01-01",
  "2027-01-18",
  "2027-02-15",
  "2027-03-26",
  "2027-05-31",
  "2027-06-18",
  "2027-07-05",
  "2027-09-06",
  "2027-11-26",
]);

const US_EARLY_CLOSES_2027 = new Map([
  ["2027-11-25", 13 * 60],
  ["2027-12-24", 13 * 60],
  ["2027-12-31", 13 * 60],
]);

function usDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function getVenueSessionStatus(
  assetType: AssetType,
  now = new Date(),
): VenueSessionStatus {
  if (assetType === "crypto") {
    return { kind: "open", phase: "regular" };
  }
  if (assetType === "hk") {
    const { weekday, minutes } = zonedClock(now, "Asia/Hong_Kong");
    if (!isWeekday(weekday)) return { kind: "closed", reason: "weekend" };
    if (minutes >= 12 * 60 && minutes < 13 * 60) {
      return { kind: "closed", reason: "lunch" };
    }
    if (minutes >= 9 * 60 + 30 && minutes < 16 * 60) {
      return { kind: "open", phase: "regular" };
    }
    return { kind: "closed", reason: "outside_hours" };
  }
  if (assetType === "cn") {
    const { weekday, minutes } = zonedClock(now, "Asia/Shanghai");
    if (!isWeekday(weekday)) return { kind: "closed", reason: "weekend" };
    if (minutes >= 11 * 60 + 30 && minutes < 13 * 60) {
      return { kind: "closed", reason: "lunch" };
    }
    if (
      (minutes >= 9 * 60 + 30 && minutes < 11 * 60 + 30) ||
      (minutes >= 13 * 60 && minutes < 15 * 60)
    ) {
      return { kind: "open", phase: "regular" };
    }
    return { kind: "closed", reason: "outside_hours" };
  }

  const date = usDate(now);
  const holidays =
    date.startsWith("2026-") ? US_HOLIDAYS_2026 : US_HOLIDAYS_2027;
  if (holidays.has(date)) return { kind: "closed", reason: "holiday" };
  const earlyClose =
    date.startsWith("2026-")
      ? US_EARLY_CLOSES_2026.get(date)
      : US_EARLY_CLOSES_2027.get(date);
  if (earlyClose !== undefined) {
    const { minutes } = zonedClock(now, "America/New_York");
    if (minutes >= 4 * 60 && minutes < earlyClose) {
      return { kind: "early_close", closeMinutes: earlyClose };
    }
  }

  const phase = getUsMarketPhase(now);
  if (phase === "regular" || phase === "pre" || phase === "post" || phase === "overnight") {
    return { kind: "open", phase };
  }
  return { kind: "closed", reason: "weekend" };
}

/** Regular session for this asset: crypto always live; equities by venue clock. */
export function isAssetSessionOpen(
  assetType: AssetType,
  now = new Date(),
): boolean {
  if (assetType === "crypto") return true;
  if (assetType === "hk") return isHkRegularSessionOpen(now);
  if (assetType === "cn") return isCnRegularSessionOpen(now);
  return isUsRegularSessionOpen(now);
}

/**
 * US equity clock phase (America/New_York, weekends → closed).
 * Pre 04:00–09:30 · Regular 09:30–16:00 · Post 16:00–20:00 · Overnight 20:00–04:00.
 */
export type UsMarketPhase =
  | "pre"
  | "regular"
  | "post"
  | "overnight"
  | "closed";

export function getUsMarketPhase(now = new Date()): UsMarketPhase {
  const { weekday, minutes } = zonedClock(now, "America/New_York");
  if (!isWeekday(weekday)) return "closed";
  if (minutes >= 4 * 60 && minutes < 9 * 60 + 30) return "pre";
  if (minutes >= 9 * 60 + 30 && minutes < 16 * 60) return "regular";
  if (minutes >= 16 * 60 && minutes < 20 * 60) return "post";
  // 20:00–24:00 and 00:00–04:00 weekday overnight window
  return "overnight";
}

// Session-clock formatters are constructed once per zone: these helpers run on
// every quote poll / render decision, and Intl.DateTimeFormat is expensive.
const zonedClockFormatters = new Map<string, Intl.DateTimeFormat>();
function zonedClock(now: Date, timeZone: string) {
  let formatter = zonedClockFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    zonedClockFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  return {
    weekday: get("weekday"),
    minutes: hour * 60 + Number(get("minute")),
  };
}

function isWeekday(weekday: string) {
  return weekday !== "Sat" && weekday !== "Sun";
}

/** US regular: Mon–Fri 09:30–16:00 America/New_York */
export function isUsRegularSessionOpen(now = new Date()): boolean {
  const { weekday, minutes } = zonedClock(now, "America/New_York");
  if (!isWeekday(weekday)) return false;
  return minutes >= 9 * 60 + 30 && minutes < 16 * 60;
}

/** True when unix-sec bar open falls in US regular session (ET). */
export function isUsRegularSessionBarTime(unixSec: number): boolean {
  return isUsRegularSessionOpen(new Date(unixSec * 1000));
}

/** Drop pre/post/overnight minute bars — for vendors without a session flag. */
export function filterUsRegularSessionBars<T extends { time: number }>(
  bars: T[],
): T[] {
  return bars.filter((b) => isUsRegularSessionBarTime(b.time));
}

/** True before 16:00 America/New_York (same calendar day, any weekday). */
export function isBeforeUsRegularClose(now = new Date()): boolean {
  const { minutes } = zonedClock(now, "America/New_York");
  return minutes < 16 * 60;
}

/** Calendar trade date `YYYY-MM-DD` in America/New_York. */
export function usTradeDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Post-close window for daily digests: weekday after US regular close.
 * Default 16:00–17:00 ET (inclusive start, exclusive end).
 */
export function isUsMarketCloseWindow(
  now = new Date(),
  opts?: { startMinutes?: number; endMinutes?: number },
): boolean {
  const start = opts?.startMinutes ?? 16 * 60;
  const end = opts?.endMinutes ?? 17 * 60;
  const { weekday, minutes } = zonedClock(now, "America/New_York");
  if (!isWeekday(weekday)) return false;
  return minutes >= start && minutes < end;
}

/**
 * ET calendar midnight window (any day of week).
 * Default 00:00–01:00 America/New_York so a ~45s worker poll can hit once.
 */
export function isUsMidnightWindow(
  now = new Date(),
  opts?: { startMinutes?: number; endMinutes?: number },
): boolean {
  const start = opts?.startMinutes ?? 0;
  const end = opts?.endMinutes ?? 60;
  const { minutes } = zonedClock(now, "America/New_York");
  return minutes >= start && minutes < end;
}

/** HK continuous: Mon–Fri 09:30–12:00 & 13:00–16:00 Asia/Hong_Kong */
export function isHkRegularSessionOpen(now = new Date()): boolean {
  const { weekday, minutes } = zonedClock(now, "Asia/Hong_Kong");
  if (!isWeekday(weekday)) return false;
  const morning = minutes >= 9 * 60 + 30 && minutes < 12 * 60;
  const afternoon = minutes >= 13 * 60 && minutes < 16 * 60;
  return morning || afternoon;
}

/** A-share: Mon–Fri 09:30–11:30 & 13:00–15:00 Asia/Shanghai */
export function isCnRegularSessionOpen(now = new Date()): boolean {
  const { weekday, minutes } = zonedClock(now, "Asia/Shanghai");
  if (!isWeekday(weekday)) return false;
  const morning = minutes >= 9 * 60 + 30 && minutes < 11 * 60 + 30;
  const afternoon = minutes >= 13 * 60 && minutes < 15 * 60;
  return morning || afternoon;
}

export function getEquitySession(now = new Date()): EquitySession {
  const usOpen = isUsRegularSessionOpen(now);
  const hkOpen = isHkRegularSessionOpen(now);
  const cnOpen = isCnRegularSessionOpen(now);
  return { usOpen, hkOpen, cnOpen, anyOpen: usOpen || hkOpen || cnOpen };
}
