import { describe, expect, it } from "vitest";
import {
  cardSummary,
  filterAndSortDueCards,
  isCardDue,
  type ResearchCardDueRow,
} from "./due-cards";

/** Local noon on 2027-01-02 — avoids UTC edge when constructing Date from YMD. */
const NOW = new Date(2027, 0, 2, 12, 0, 0);

function row(
  partial: Partial<ResearchCardDueRow> & Pick<ResearchCardDueRow, "id" | "reviewAt">,
): ResearchCardDueRow {
  return {
    symbol: "AAPL",
    assetType: "stock",
    whyWatch: "",
    question: "",
    ...partial,
  };
}

describe("isCardDue", () => {
  it("treats null and undefined as not due", () => {
    expect(isCardDue(null, NOW)).toBe(false);
    expect(isCardDue(undefined, NOW)).toBe(false);
  });

  it("treats a future local date as not due", () => {
    expect(isCardDue("2027-01-03", NOW)).toBe(false);
    expect(isCardDue("2027-01-03T00:00:00.000Z", NOW)).toBe(false);
  });

  it("treats today local as due", () => {
    expect(isCardDue("2027-01-02", NOW)).toBe(true);
  });

  it("treats yesterday as due", () => {
    expect(isCardDue("2027-01-01", NOW)).toBe(true);
  });
});

describe("filterAndSortDueCards", () => {
  it("drops null reviewAt and future dates; sorts overdue before today", () => {
    const cards: Array<Omit<ResearchCardDueRow, "reviewAt"> & { reviewAt: string | null }> = [
      row({ id: "future", reviewAt: "2027-01-10", symbol: "FUT" }),
      row({ id: "today", reviewAt: "2027-01-02", symbol: "TODAY" }),
      row({ id: "old", reviewAt: "2026-12-20", symbol: "OLD" }),
      { id: "none", symbol: "NONE", assetType: "stock", whyWatch: "x", question: "", reviewAt: null },
    ];
    const sorted = filterAndSortDueCards(cards, NOW);
    expect(sorted.map((c) => c.id)).toEqual(["old", "today"]);
  });
});

describe("cardSummary", () => {
  it("prefers whyWatch, then question, then symbol", () => {
    expect(
      cardSummary({ whyWatch: "thesis", question: "q", symbol: "AAPL" }),
    ).toBe("thesis");
    expect(cardSummary({ whyWatch: "  ", question: "open?", symbol: "AAPL" })).toBe(
      "open?",
    );
    expect(cardSummary({ whyWatch: "", question: "", symbol: "AAPL" })).toBe("AAPL");
  });
});
