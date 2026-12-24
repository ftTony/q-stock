import { describe, expect, it } from "vitest";
import { buildReplayPaperShadow } from "@/lib/strategy/replay-paper-shadow";

const day = (iso: string) => new Date(`${iso}T15:00:00.000Z`).getTime();

describe("buildReplayPaperShadow", () => {
  it("returns empty counts when both sides empty", () => {
    const r = buildReplayPaperShadow([], []);
    expect(r.counts).toEqual({
      matched: 0,
      missed: 0,
      extra: 0,
      sideMismatch: 0,
    });
    expect(r.items).toEqual([]);
  });

  it("flags missed when replay has trade and paper has none", () => {
    const r = buildReplayPaperShadow(
      [{ side: "buy", time: day("2024-06-01"), price: 10, qty: 1 }],
      [],
    );
    expect(r.counts.missed).toBe(1);
    expect(r.items[0]?.kind).toBe("missed");
  });

  it("flags extra when paper fill has no replay twin", () => {
    const r = buildReplayPaperShadow(
      [],
      [
        {
          id: "o1",
          side: "buy",
          filledAt: "2024-06-01T15:00:00.000Z",
        },
      ],
    );
    expect(r.counts.extra).toBe(1);
    expect(r.items[0]?.kind).toBe("extra");
  });

  it("matches same day and side one-to-one", () => {
    const r = buildReplayPaperShadow(
      [
        { side: "buy", time: day("2024-06-01"), price: 10, qty: 1 },
        { side: "sell", time: day("2024-06-10"), price: 11, qty: 1 },
      ],
      [
        { id: "a", side: "buy", filledAt: "2024-06-01T18:00:00.000Z" },
        { id: "b", side: "sell", filledAt: "2024-06-10T18:00:00.000Z" },
      ],
    );
    expect(r.counts.matched).toBe(2);
    expect(r.counts.missed).toBe(0);
    expect(r.counts.extra).toBe(0);
  });

  it("pairs same-day opposite sides as sideMismatch", () => {
    const r = buildReplayPaperShadow(
      [{ side: "buy", time: day("2024-06-01"), price: 10, qty: 1 }],
      [{ id: "x", side: "sell", filledAt: "2024-06-01T12:00:00.000Z" }],
    );
    expect(r.counts.sideMismatch).toBe(1);
    expect(r.counts.missed).toBe(0);
    expect(r.counts.extra).toBe(0);
  });

  it("greedy matches two buys on same day leaving one extra", () => {
    const r = buildReplayPaperShadow(
      [{ side: "buy", time: day("2024-06-01"), price: 10, qty: 1 }],
      [
        { id: "a", side: "buy", filledAt: "2024-06-01T10:00:00.000Z" },
        { id: "b", side: "buy", filledAt: "2024-06-01T16:00:00.000Z" },
      ],
    );
    expect(r.counts.matched).toBe(1);
    expect(r.counts.extra).toBe(1);
  });
});
