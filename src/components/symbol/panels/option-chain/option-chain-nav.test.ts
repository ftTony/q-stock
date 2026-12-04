import { describe, expect, it } from "vitest";
import {
  defaultNavigableStrike,
  navigableStrikes,
  stepNavigableStrike,
} from "./option-chain-nav";
import type { StrikeRow } from "./option-chain-utils";

function row(strike: number, call = true, put = true): StrikeRow {
  return {
    strike,
    call: call ? ({ symbol: `C${strike}` } as StrikeRow["call"]) : undefined,
    put: put ? ({ symbol: `P${strike}` } as StrikeRow["put"]) : undefined,
  };
}

describe("option-chain-nav", () => {
  const rows = [25, 30, 35, 40, 45].map((s) => row(s));

  it("lists strikes with a live contract", () => {
    expect(navigableStrikes(rows, "call", 37, "all")).toEqual([
      25, 30, 35, 40, 45,
    ]);
    expect(
      navigableStrikes([row(30, true, false)], "put", null, "all"),
    ).toEqual([]);
  });

  it("respects moneyness filter", () => {
    expect(navigableStrikes(rows, "call", 37, "itm")).toEqual([25, 30, 35]);
    expect(navigableStrikes(rows, "put", 37, "itm")).toEqual([40, 45]);
  });

  it("defaults to ATM", () => {
    expect(defaultNavigableStrike([25, 30, 35, 40], 37)).toBe(35);
  });

  it("steps and clamps", () => {
    const strikes = [25, 30, 35, 40];
    expect(stepNavigableStrike(strikes, 30, 1, 37)).toBe(35);
    expect(stepNavigableStrike(strikes, 25, -1, 37)).toBe(25);
    expect(stepNavigableStrike(strikes, null, 1, 37)).toBe(35);
  });
});
