import { describe, expect, it } from "vitest";

/**
 * Mirrors deriveEquityEvents jump math — keep in sync with corporate-events.ts.
 * Full paged fetch is integration-tested against live brokers.
 */
function detectRatioJumps(
  ratioAt: Array<{ time: number; ratio: number }>,
  epsilon = 0.005,
) {
  const events: Array<{ time: number; factor: number; kind: string }> = [];
  for (let i = 1; i < ratioAt.length; i++) {
    const prev = ratioAt[i - 1]!;
    const cur = ratioAt[i]!;
    if (!(prev.ratio > 0) || !(cur.ratio > 0)) continue;
    const factor = prev.ratio / cur.ratio;
    if (Math.abs(factor - 1) < epsilon) continue;
    if (!Number.isFinite(factor) || factor <= 0) continue;
    events.push({
      time: cur.time,
      factor,
      kind:
        factor > 1.5 ? "split" : factor < 1 / 1.5 ? "reverseSplit" : "exDividend",
    });
  }
  return events;
}

describe("corporate event ratio jumps", () => {
  it("detects NVDA-style 10:1 split from none/fwd ratio drop", () => {
    const ratioAt = [
      { time: 1717372800, ratio: 10.03 }, // pre-split
      { time: 1717459200, ratio: 10.03 },
      { time: 1717977600, ratio: 1.003 }, // ex-date
      { time: 1718064000, ratio: 1.003 },
    ];
    const events = detectRatioJumps(ratioAt);
    expect(events).toHaveLength(1);
    expect(events[0]?.kind).toBe("split");
    expect(events[0]?.factor).toBeCloseTo(10, 0);
    expect(events[0]?.time).toBe(1717977600);
  });

  it("ignores tiny dividend noise under epsilon", () => {
    const ratioAt = [
      { time: 1, ratio: 1.003 },
      { time: 2, ratio: 1.002 },
      { time: 3, ratio: 1.001 },
    ];
    expect(detectRatioJumps(ratioAt)).toHaveLength(0);
  });
});
