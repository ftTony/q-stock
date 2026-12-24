import {
  sideMatchesMoney,
  type MoneyFilter,
  type StrikeRow,
} from "./option-chain-utils";

/** Strikes that can be selected on one side (contract + moneyness). */
export function navigableStrikes(
  rows: StrikeRow[],
  kind: "call" | "put",
  spotN: number | null,
  money: MoneyFilter,
): number[] {
  const out: number[] = [];
  for (const r of rows) {
    const leg = kind === "call" ? r.call : r.put;
    if (!leg) continue;
    if (spotN != null && !sideMatchesMoney(kind, r.strike, spotN, money)) {
      continue;
    }
    out.push(r.strike);
  }
  return out;
}

/** Nearest strike to spot (ATM), else middle of the list. */
export function defaultNavigableStrike(
  strikes: number[],
  spotN: number | null,
): number | null {
  if (!strikes.length) return null;
  if (spotN == null || !(spotN > 0)) {
    return strikes[Math.floor(strikes.length / 2)] ?? null;
  }
  let best = strikes[0]!;
  let bestDist = Math.abs(best - spotN);
  for (let i = 1; i < strikes.length; i++) {
    const s = strikes[i]!;
    const d = Math.abs(s - spotN);
    if (d < bestDist) {
      best = s;
      bestDist = d;
    }
  }
  return best;
}

/** Move ±1 along `strikes`; clamp at ends. No current → ATM/default. */
export function stepNavigableStrike(
  strikes: number[],
  current: number | null,
  dir: -1 | 1,
  spotN: number | null,
): number | null {
  if (!strikes.length) return null;
  if (current == null || !strikes.includes(current)) {
    return defaultNavigableStrike(strikes, spotN);
  }
  const idx = strikes.indexOf(current);
  const next = idx + dir;
  if (next < 0) return strikes[0]!;
  if (next >= strikes.length) return strikes[strikes.length - 1]!;
  return strikes[next]!;
}
