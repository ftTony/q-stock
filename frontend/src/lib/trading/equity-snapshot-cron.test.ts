import { describe, expect, it } from "vitest";
import {
  EQUITY_SNAPSHOT_BATCH,
  shouldRunDailyEquityJob,
} from "@/lib/trading/equity-snapshot-cron";

describe("shouldRunDailyEquityJob", () => {
  it("runs after 00:05 UTC when yesterday not yet written", () => {
    expect(
      shouldRunDailyEquityJob(new Date("2026-12-01T00:06:00.000Z"), null),
    ).toBe(true);
    expect(
      shouldRunDailyEquityJob(
        new Date("2026-12-01T00:06:00.000Z"),
        "2026-11-29",
      ),
    ).toBe(true);
  });

  it("skips before 00:05 UTC", () => {
    expect(
      shouldRunDailyEquityJob(new Date("2026-12-01T00:04:00.000Z"), null),
    ).toBe(false);
  });

  it("skips if already ran for yesterday", () => {
    expect(
      shouldRunDailyEquityJob(
        new Date("2026-12-01T01:00:00.000Z"),
        "2026-11-30",
      ),
    ).toBe(false);
  });
});

describe("EQUITY_SNAPSHOT_BATCH", () => {
  it("caps batch size", () => {
    expect(EQUITY_SNAPSHOT_BATCH).toBe(50);
  });
});
