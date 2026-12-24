import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/symbol/plan/symbol-plan-binding", () => ({
  getBoundStrategyId: vi.fn(),
}));

import { getBoundStrategyId } from "@/components/symbol/plan/symbol-plan-binding";
import { resolveReviseStrategyId } from "@/components/symbol/rail/resolve-revise-strategy-id";


const getBound = vi.mocked(getBoundStrategyId);

describe("resolveReviseStrategyId", () => {
  beforeEach(() => {
    getBound.mockReset();
  });

  it("prefers live preferStrategyId over storage and fills", () => {
    getBound.mockReturnValue("bound-1");
    const id = resolveReviseStrategyId(
      "stock",
      "AAPL",
      [
        {
          strategyId: "fill-1",
          status: "filled",
          filledAt: "2026-01-02T00:00:00.000Z",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      "live-1",
    );
    expect(id).toBe("live-1");
  });

  it("prefers bound strategy over tagged fills", () => {
    getBound.mockReturnValue("bound-1");
    const id = resolveReviseStrategyId("stock", "AAPL", [
      {
        strategyId: "fill-1",
        status: "filled",
        filledAt: "2026-01-02T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    expect(id).toBe("bound-1");
  });

  it("picks newest tagged fill when unbound", () => {
    getBound.mockReturnValue(null);
    const id = resolveReviseStrategyId("stock", "AAPL", [
      {
        strategyId: "old",
        status: "filled",
        filledAt: "2026-01-01T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        strategyId: "new",
        status: "filled",
        filledAt: "2026-01-03T00:00:00.000Z",
        createdAt: "2026-01-02T00:00:00.000Z",
      },
      {
        strategyId: "cancelled-tag",
        status: "cancelled",
        filledAt: "2026-01-04T00:00:00.000Z",
        createdAt: "2026-01-04T00:00:00.000Z",
      },
    ]);
    expect(id).toBe("new");
  });

  it("returns null when nothing to revise", () => {
    getBound.mockReturnValue(null);
    expect(resolveReviseStrategyId("stock", "AAPL", [])).toBeNull();
  });
});
