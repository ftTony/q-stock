import type { AssetType, OhlcvBar } from "@/lib/types";

export type CandleConflict = {
  time: number;
  previous: OhlcvBar;
  incoming: OhlcvBar;
};

export function normalizeCandleTimestamp(time: number): number {
  if (!Number.isFinite(time) || time <= 0) return 0;
  return time > 1e12 ? Math.floor(time / 1000) : Math.floor(time);
}

export function utcDayKey(time: number): string {
  const normalized = normalizeCandleTimestamp(time);
  if (!normalized) return "";
  return new Date(normalized * 1000).toISOString().slice(0, 10);
}

function validCandle(bar: OhlcvBar): boolean {
  const values = [bar.open, bar.high, bar.low, bar.close];
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) return false;
  if (!Number.isFinite(bar.volume) || bar.volume < 0) return false;
  if (bar.high < bar.low) return false;
  if (bar.high < Math.max(bar.open, bar.close)) return false;
  if (bar.low > Math.min(bar.open, bar.close)) return false;
  return true;
}

export function sanitizeCandleSeries(
  bars: OhlcvBar[],
  _opts?: { dailyGapPolicy?: "leave_gap" },
): OhlcvBar[] {
  const byTime = new Map<number, OhlcvBar>();
  for (const bar of bars) {
    const time = normalizeCandleTimestamp(bar.time);
    if (!time || !validCandle(bar)) continue;
    byTime.set(time, { ...bar, time });
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export function findCandleConflicts(
  previous: OhlcvBar[],
  incoming: OhlcvBar[],
): CandleConflict[] {
  const oldByTime = new Map(previous.map((bar) => [normalizeCandleTimestamp(bar.time), bar]));
  const conflicts: CandleConflict[] = [];
  for (const next of incoming) {
    const time = normalizeCandleTimestamp(next.time);
    const old = oldByTime.get(time);
    if (!old) continue;
    if (
      old.open !== next.open ||
      old.high !== next.high ||
      old.low !== next.low ||
      old.close !== next.close ||
      old.volume !== next.volume
    ) {
      conflicts.push({ time, previous: old, incoming: next });
    }
  }
  return conflicts;
}

const zonedFormatters = new Map<string, Intl.DateTimeFormat>();

function zonedParts(unixSec: number, timeZone: string) {
  let formatter = zonedFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    zonedFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(new Date(unixSec * 1000));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  return {
    weekday: get("weekday"),
    minutes: hour * 60 + Number(get("minute")),
  };
}

function isWeekday(weekday: string): boolean {
  return weekday !== "Sat" && weekday !== "Sun";
}

export function filterIntradayBarsByVenue(
  bars: OhlcvBar[],
  assetType: AssetType,
  extendedHours: boolean,
): OhlcvBar[] {
  if (extendedHours || assetType === "crypto") return sanitizeCandleSeries(bars);
  return sanitizeCandleSeries(bars).filter((bar) => {
    const time = normalizeCandleTimestamp(bar.time);
    if (assetType === "stock") {
      const { weekday, minutes } = zonedParts(time, "America/New_York");
      return (
        isWeekday(weekday) &&
        minutes >= 9 * 60 + 30 &&
        minutes < 16 * 60
      );
    }
    if (assetType === "hk") {
      const { weekday, minutes } = zonedParts(time, "Asia/Hong_Kong");
      return (
        isWeekday(weekday) &&
        ((minutes >= 9 * 60 + 30 && minutes < 12 * 60) ||
          (minutes >= 13 * 60 && minutes < 16 * 60))
      );
    }
    const { weekday, minutes } = zonedParts(time, "Asia/Shanghai");
    return (
      isWeekday(weekday) &&
      ((minutes >= 9 * 60 + 30 && minutes < 11 * 60 + 30) ||
        (minutes >= 13 * 60 && minutes < 15 * 60))
    );
  });
}
