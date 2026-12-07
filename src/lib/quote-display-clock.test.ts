import { describe, expect, it } from "vitest";
import {
  browserTimeZone,
  resolveChartTimeZone,
} from "@/lib/quote-display-clock";

describe("resolveChartTimeZone", () => {
  it("uses exchange zones in venue (eastern) mode", () => {
    expect(resolveChartTimeZone("stock", "eastern")).toBe("America/New_York");
    expect(resolveChartTimeZone("hk", "eastern")).toBe("Asia/Hong_Kong");
    expect(resolveChartTimeZone("cn", "eastern")).toBe("Asia/Shanghai");
    expect(resolveChartTimeZone("crypto", "eastern")).toBe("UTC");
  });

  it("uses browser zone in local mode", () => {
    expect(resolveChartTimeZone("stock", "local")).toBe(browserTimeZone());
  });
});
