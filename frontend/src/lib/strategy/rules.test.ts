import { describe, expect, it } from "vitest";
import { parseStrategyRules, strategyRulesSchema } from "@/lib/strategy/rules";

const base = {
  version: 1 as const,
  market: "stock" as const,
  sizing: { mode: "fixedNotional" as const, notional: 5000 },
};

describe("strategyRulesSchema new clauses", () => {
  it("accepts rsi_threshold / momentum_pct / drawdown_from_high", () => {
    const rules = parseStrategyRules({
      ...base,
      entry: [
        { type: "rsi_threshold", period: 14, level: 30, op: "cross_up" },
        { type: "momentum_pct", lookback: 20, pct: 2, op: "gt" },
      ],
      exit: [
        { type: "drawdown_from_high", lookback: 60, pct: 8 },
        { type: "rsi_threshold", period: 14, level: 70, op: "cross_down" },
      ],
    });
    expect(rules.entry).toHaveLength(2);
    expect(rules.exit[0]?.type).toBe("drawdown_from_high");
  });

  it("rejects invalid rsi level", () => {
    const r = strategyRulesSchema.safeParse({
      ...base,
      entry: [{ type: "rsi_threshold", period: 14, level: 0, op: "gt" }],
      exit: [{ type: "stop_pct", pct: 5 }],
    });
    expect(r.success).toBe(false);
  });

  it("rejects non-positive momentum pct", () => {
    const r = strategyRulesSchema.safeParse({
      ...base,
      entry: [{ type: "momentum_pct", lookback: 5, pct: 0, op: "gt" }],
      exit: [{ type: "stop_pct", pct: 5 }],
    });
    expect(r.success).toBe(false);
  });
});
