import { describe, expect, it } from "vitest";
import {
  formatCompactAmount,
  formatDate,
  formatGroupedNumber,
  formatNumber,
  formatTime,
  marketTimeZoneLabel,
  MARKET_TIME_ZONES,
} from "@/lib/format-number";

describe("formatNumber", () => {
  it("defaults to en-US grouping", () => {
    expect(formatNumber(1234.5, { maximumFractionDigits: 1 })).toBe("1,234.5");
  });

  it("accepts an explicit locale", () => {
    const de = formatNumber(1234.5, {
      locale: "de-DE",
      maximumFractionDigits: 1,
    });
    expect(de).toMatch(/1.?234/);
  });
});

describe("formatGroupedNumber", () => {
  it("keeps locale thousands separators", () => {
    expect(formatGroupedNumber(1_234_567, { locale: "en-US" })).toBe(
      "1,234,567",
    );
    expect(formatGroupedNumber(1_234_567, { locale: "zh-CN" })).toMatch(
      /1.?234.?567/,
    );
  });
});

describe("formatCompactAmount", () => {
  it("uses 万/亿/万亿 for zh (skips 千/百万)", () => {
    expect(formatCompactAmount(1.5e12, { locale: "zh-CN" })).toContain("万亿");
    expect(formatCompactAmount(2.5e8, { locale: "zh-CN" })).toContain("亿");
    // 320万 — not 3.2百万
    expect(formatCompactAmount(3.2e6, { locale: "zh-CN" })).toMatch(/万$/);
    expect(formatCompactAmount(3.2e6, { locale: "zh-CN" })).not.toContain("百万");
    expect(formatCompactAmount(5.5e4, { locale: "zh-CN" })).toContain("万");
    // below 1万 → plain grouped number, no 千
    const underWan = formatCompactAmount(4_200, { locale: "zh-CN" });
    expect(underWan).not.toContain("千");
    expect(underWan).toMatch(/4.?200/);
  });

  it("uses K/M/B/T for non-zh locales", () => {
    expect(formatCompactAmount(1.5e12, { locale: "en" })).toMatch(/T$/);
    expect(formatCompactAmount(2.5e9, { locale: "en" })).toMatch(/B$/);
    expect(formatCompactAmount(3.2e6, { locale: "en" })).toMatch(/M$/);
    expect(formatCompactAmount(4_200, { locale: "en" })).toMatch(/K$/);
  });
});

describe("formatTime", () => {
  const noonUtc = Date.UTC(2026, 0, 15, 12, 0, 0);

  it("defaults to UTC for SSR stability", () => {
    expect(formatTime(noonUtc)).toBe("12:00:00");
  });

  it("maps assetType to market zones", () => {
    expect(MARKET_TIME_ZONES.stock).toBe("America/New_York");
    expect(MARKET_TIME_ZONES.cn).toBe("Asia/Shanghai");
    const et = formatTime(noonUtc, { assetType: "stock" });
    // 12:00 UTC → 07:00 ET (standard) or 08:00 EDT — January is EST
    expect(et).toBe("07:00:00");
    expect(marketTimeZoneLabel("cn")).toBe("CST");
  });
});

describe("formatDate", () => {
  it("formats UTC calendar date stably", () => {
    expect(formatDate(Date.UTC(2026, 0, 15))).toBe("01/15/2026");
  });

  it("follows locale date order when locale is set", () => {
    const zh = formatDate(Date.UTC(2026, 0, 15), { locale: "zh-CN" });
    expect(zh).toMatch(/2026/);
    expect(zh).toMatch(/01|1/);
    expect(zh).toMatch(/15/);
  });
});
