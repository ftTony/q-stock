import { describe, expect, it, beforeEach } from "vitest";
import {
  isLongbridgeCircuitOpen,
  resetLongbridgeCircuitForTest,
  shouldTripLongbridgeCircuit,
  tripLongbridgeCircuit,
} from "@/lib/market/providers/longbridge-circuit";

describe("longbridge circuit", () => {
  beforeEach(() => resetLongbridgeCircuitForTest());

  it("opens for a cooldown after trip", () => {
    const now = 1_000_000;
    tripLongbridgeCircuit(60_000, now);
    expect(isLongbridgeCircuitOpen(now + 1_000)).toBe(true);
    expect(isLongbridgeCircuitOpen(now + 60_001)).toBe(false);
  });

  it("trips on Connect / timeout messages", () => {
    expect(
      shouldTripLongbridgeCircuit("client error (Connect)"),
    ).toBe(true);
    expect(
      shouldTripLongbridgeCircuit("Longbridge candles timeout after 5000ms"),
    ).toBe(true);
    expect(shouldTripLongbridgeCircuit("no candles for NVDA.US")).toBe(
      false,
    );
  });
});
