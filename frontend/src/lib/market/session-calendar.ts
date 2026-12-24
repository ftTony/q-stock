import type { AssetType } from "@/lib/types";
import type { VenueSessionStatus } from "@/lib/market/session";
import {
  lookupTradeDay,
  type FutuTradeMarket,
  type TradeDayInfo,
} from "@/lib/market/trading-calendar-store";

const ymdFormatters = new Map<string, Intl.DateTimeFormat>();

function venueYmd(timeZone: string, now: Date): string {
  let fmt = ymdFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    ymdFormatters.set(timeZone, fmt);
  }
  return fmt.format(now);
}

export function assetTypeToTradeMarket(
  assetType: AssetType,
): FutuTradeMarket | null {
  if (assetType === "stock") return "US";
  if (assetType === "hk") return "HK";
  if (assetType === "cn") return "SH";
  return null;
}

function venueTimeZone(assetType: AssetType): string | null {
  if (assetType === "stock") return "America/New_York";
  if (assetType === "hk") return "Asia/Hong_Kong";
  if (assetType === "cn") return "Asia/Shanghai";
  return null;
}

/** Standard continuous-session seconds (ex lunch) for shortened-day detection. */
const FULL_TRADE_SECONDS: Record<FutuTradeMarket, number> = {
  US: 23400, // 6.5h
  HK: 19800, // 5.5h
  SH: 14400, // 4h
};

const zonedMinuteFormatters = new Map<string, Intl.DateTimeFormat>();

function venueMinutes(timeZone: string, now: Date): number {
  let formatter = zonedMinuteFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    zonedMinuteFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  return hour * 60 + Number(get("minute"));
}

/**
 * Overlay Futu calendar on clock-only status.
 * Unknown / unwarmed (typical in the browser) → unchanged clock status.
 * Warming happens only on the server (API route + worker).
 */
export function applyTradingCalendarToStatus(
  assetType: AssetType,
  now: Date,
  clockStatus: VenueSessionStatus,
): VenueSessionStatus {
  const market = assetTypeToTradeMarket(assetType);
  const tz = venueTimeZone(assetType);
  if (!market || !tz) return clockStatus;

  const ymd = venueYmd(tz, now);
  const hit = lookupTradeDay(market, ymd);
  if (hit.status === "unknown") return clockStatus;
  if (hit.status === "holiday") {
    // Trading-days omit weekends too — keep clock's weekend reason; only
    // promote weekday absences to holiday (Christmas, etc.).
    if (clockStatus.kind === "closed" && clockStatus.reason === "weekend") {
      return clockStatus;
    }
    return { kind: "closed", reason: "holiday" };
  }
  return refineOpenStatusWithTradeDay(
    assetType,
    market,
    tz,
    now,
    hit.info,
    clockStatus,
  );
}

function refineOpenStatusWithTradeDay(
  assetType: AssetType,
  market: FutuTradeMarket,
  tz: string,
  now: Date,
  info: TradeDayInfo,
  clockStatus: VenueSessionStatus,
): VenueSessionStatus {
  const minutes = venueMinutes(tz, now);

  if (info.tradeDateType === "MORNING") {
    if (assetType === "hk") {
      if (minutes >= 9 * 60 + 30 && minutes < 12 * 60) {
        return { kind: "open", phase: "regular" };
      }
      if (minutes >= 12 * 60) {
        return { kind: "early_close", closeMinutes: 12 * 60 };
      }
    }
    if (assetType === "cn") {
      if (minutes >= 9 * 60 + 30 && minutes < 11 * 60 + 30) {
        return { kind: "open", phase: "regular" };
      }
      if (minutes >= 11 * 60 + 30) {
        return { kind: "early_close", closeMinutes: 11 * 60 + 30 };
      }
    }
    if (assetType === "stock") {
      const closeMin = 9 * 60 + 30 + Math.floor(info.tradeSecond / 60);
      if (minutes >= 9 * 60 + 30 && minutes < closeMin) {
        return { kind: "open", phase: "regular" };
      }
      if (minutes >= closeMin && minutes < 20 * 60) {
        return { kind: "early_close", closeMinutes: closeMin };
      }
    }
  }

  if (info.tradeDateType === "AFTERNOON") {
    if (assetType === "hk") {
      if (minutes >= 13 * 60 && minutes < 16 * 60) {
        return { kind: "open", phase: "regular" };
      }
      if (minutes < 13 * 60) {
        return { kind: "closed", reason: "outside_hours" };
      }
    }
    if (assetType === "cn") {
      if (minutes >= 13 * 60 && minutes < 15 * 60) {
        return { kind: "open", phase: "regular" };
      }
      if (minutes < 13 * 60) {
        return { kind: "closed", reason: "outside_hours" };
      }
    }
  }

  const full = FULL_TRADE_SECONDS[market];
  if (
    info.tradeDateType === "WHOLE" &&
    info.tradeSecond > 0 &&
    info.tradeSecond < full * 0.85
  ) {
    if (assetType === "stock") {
      const closeMin = 9 * 60 + 30 + Math.floor(info.tradeSecond / 60);
      if (minutes >= 9 * 60 + 30 && minutes < closeMin) {
        return { kind: "open", phase: "regular" };
      }
      if (minutes >= closeMin && minutes < 16 * 60) {
        return { kind: "early_close", closeMinutes: closeMin };
      }
    }
  }

  return clockStatus;
}
