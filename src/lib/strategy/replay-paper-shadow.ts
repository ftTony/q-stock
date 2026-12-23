/** Day+side greedy pairing of replay trades vs tagged paper fills. */

export type ShadowReplayTrade = {
  side: string;
  time: number;
  price?: number;
  qty?: number;
};

export type ShadowPaperFill = {
  id: string;
  side: string;
  filledAt: string;
};

export type ShadowItemKind = "matched" | "missed" | "extra" | "sideMismatch";

export type ShadowItem = {
  kind: ShadowItemKind;
  day: string;
  replaySide?: "buy" | "sell";
  paperSide?: "buy" | "sell";
  paperOrderId?: string;
};

export type ShadowResult = {
  counts: Record<ShadowItemKind, number>;
  items: ShadowItem[];
};

function normSide(side: string): "buy" | "sell" | null {
  const s = side.toLowerCase();
  if (s === "buy" || s === "sell") return s;
  return null;
}

/** UTC calendar day YYYY-MM-DD. */
export function shadowDayKey(input: number | string): string | null {
  const d = typeof input === "number" ? new Date(input) : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

type Leg = {
  day: string;
  side: "buy" | "sell";
  paperOrderId?: string;
};

export function buildReplayPaperShadow(
  replayTrades: ShadowReplayTrade[],
  paperFills: ShadowPaperFill[],
): ShadowResult {
  const ruleLegs: Leg[] = [];
  for (const t of replayTrades) {
    const side = normSide(t.side);
    const day = shadowDayKey(t.time);
    if (!side || !day) continue;
    ruleLegs.push({ day, side });
  }

  const fillLegs: Leg[] = [];
  for (const f of paperFills) {
    const side = normSide(f.side);
    const day = shadowDayKey(f.filledAt);
    if (!side || !day) continue;
    fillLegs.push({ day, side, paperOrderId: f.id });
  }

  const usedFill = new Set<number>();
  const usedRule = new Set<number>();
  const items: ShadowItem[] = [];

  // Pass 1: same day + side
  for (let i = 0; i < ruleLegs.length; i++) {
    const r = ruleLegs[i]!;
    const j = fillLegs.findIndex(
      (f, idx) =>
        !usedFill.has(idx) && f.day === r.day && f.side === r.side,
    );
    if (j < 0) continue;
    usedRule.add(i);
    usedFill.add(j);
    items.push({
      kind: "matched",
      day: r.day,
      replaySide: r.side,
      paperSide: fillLegs[j]!.side,
      paperOrderId: fillLegs[j]!.paperOrderId,
    });
  }

  // Pass 2: same day, opposite side → sideMismatch
  for (let i = 0; i < ruleLegs.length; i++) {
    if (usedRule.has(i)) continue;
    const r = ruleLegs[i]!;
    const j = fillLegs.findIndex(
      (f, idx) =>
        !usedFill.has(idx) && f.day === r.day && f.side !== r.side,
    );
    if (j < 0) continue;
    usedRule.add(i);
    usedFill.add(j);
    items.push({
      kind: "sideMismatch",
      day: r.day,
      replaySide: r.side,
      paperSide: fillLegs[j]!.side,
      paperOrderId: fillLegs[j]!.paperOrderId,
    });
  }

  for (let i = 0; i < ruleLegs.length; i++) {
    if (usedRule.has(i)) continue;
    const r = ruleLegs[i]!;
    items.push({ kind: "missed", day: r.day, replaySide: r.side });
  }

  for (let j = 0; j < fillLegs.length; j++) {
    if (usedFill.has(j)) continue;
    const f = fillLegs[j]!;
    items.push({
      kind: "extra",
      day: f.day,
      paperSide: f.side,
      paperOrderId: f.paperOrderId,
    });
  }

  const counts: Record<ShadowItemKind, number> = {
    matched: 0,
    missed: 0,
    extra: 0,
    sideMismatch: 0,
  };
  for (const it of items) counts[it.kind] += 1;

  items.sort((a, b) => a.day.localeCompare(b.day));

  return { counts, items };
}
