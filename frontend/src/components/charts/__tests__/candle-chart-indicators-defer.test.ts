import { describe, expect, it, vi } from "vitest";
import {
  scheduleDeferredUserIndicatorSync,
  syncCandleIndicators,
} from "@/components/charts/candle-chart-indicators";
import { INDICATOR_CATALOG } from "@/components/charts/indicators/chart-indicator-catalog";

describe("scheduleDeferredUserIndicatorSync", () => {
  it("runs alwaysOn immediately and full on scheduled callback", () => {
    const order: string[] = [];
    let scheduled: (() => void) | null = null;
    const cancel = scheduleDeferredUserIndicatorSync(
      () => order.push("alwaysOn"),
      () => order.push("full"),
      (cb) => {
        scheduled = cb;
        return () => {
          scheduled = null;
        };
      },
    );
    expect(order).toEqual(["alwaysOn"]);
    expect(scheduled).not.toBeNull();
    scheduled!();
    expect(order).toEqual(["alwaysOn", "full"]);
    cancel();
  });
});

describe("syncCandleIndicators phase", () => {
  it("alwaysOn phase only creates alwaysOn catalog entries", () => {
    const createIndicator = vi.fn(
      (
        _value: string | { name: string; calcParams?: number[]; paneId?: string },
        _isStack?: boolean,
      ) => "id",
    );
    const removeIndicator = vi.fn();
    const chart = { createIndicator, removeIndicator };
    const ids: Record<string, string | null> = {};
    const alwaysOnIds = INDICATOR_CATALOG.filter((e) => e.alwaysOn).map(
      (e) => e.id,
    );

    syncCandleIndicators(chart, { ma: true, macd: true }, ids, {
      phase: "alwaysOn",
    });

    expect(Object.keys(ids).sort()).toEqual([...alwaysOnIds].sort());
    expect(createIndicator).toHaveBeenCalled();
    // MA/MACD not created in alwaysOn phase
    const createdNames = createIndicator.mock.calls.map(([arg]) =>
      typeof arg === "string" ? arg : arg.name,
    );
    expect(createdNames).not.toContain("MA");
    expect(createdNames).not.toContain("MACD");
  });
});
