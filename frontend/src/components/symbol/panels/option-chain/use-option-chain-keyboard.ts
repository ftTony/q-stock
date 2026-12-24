"use client";

import {
  useCallback,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import { isEditableKeyboardTarget } from "@/lib/shortcuts/guard";
import {
  navigableStrikes,
  stepNavigableStrike,
} from "./option-chain-nav";
import type { MoneyFilter, StrikeRow } from "./option-chain-utils";

type SeedPick = { kind: "call" | "put"; strike: number };

export function useOptionChainKeyboard(opts: {
  boardRef: RefObject<HTMLDivElement | null>;
  rows: StrikeRow[];
  spotN: number | null;
  money: MoneyFilter;
  showCall: boolean;
  showPut: boolean;
  seed?: SeedPick | null;
  onPickSeed?: (s: SeedPick) => void;
  onSelectSeed?: (s: SeedPick) => void;
}) {
  const {
    boardRef,
    rows,
    spotN,
    money,
    showCall,
    showPut,
    seed,
    onPickSeed,
    onSelectSeed,
  } = opts;

  const scrollSeedIntoView = useCallback(
    (kind: "call" | "put", strike: number) => {
      const root = boardRef.current;
      if (!root) return;
      const el = root.querySelector<HTMLElement>(
        `[data-oc-seed="${kind}:${strike}"]`,
      );
      el?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    [boardRef],
  );

  const onBoardKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (isEditableKeyboardTarget(e.target)) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown" && e.key !== "Enter") {
        return;
      }

      const kind: "call" | "put" =
        seed?.kind ?? (showCall ? "call" : showPut ? "put" : "call");
      if (kind === "call" && !showCall) return;
      if (kind === "put" && !showPut) return;

      if (e.key === "Enter") {
        if (!seed) return;
        e.preventDefault();
        onPickSeed?.(seed);
        return;
      }

      const strikes = navigableStrikes(rows, kind, spotN, money);
      const nextStrike = stepNavigableStrike(
        strikes,
        seed?.kind === kind ? seed.strike : null,
        e.key === "ArrowDown" ? 1 : -1,
        spotN,
      );
      if (nextStrike == null) return;
      e.preventDefault();
      onSelectSeed?.({ kind, strike: nextStrike });
      requestAnimationFrame(() => scrollSeedIntoView(kind, nextStrike));
    },
    [
      money,
      onPickSeed,
      onSelectSeed,
      rows,
      scrollSeedIntoView,
      seed,
      showCall,
      showPut,
      spotN,
    ],
  );

  return { onBoardKeyDown };
}
