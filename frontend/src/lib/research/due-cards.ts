/** Pure helpers: which research cards are due for calendar revisit. */

export type ResearchCardDueRow = {
  id: string;
  symbol: string;
  assetType: string;
  whyWatch: string;
  question: string;
  reviewAt: string;
};

function localYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Normalize reviewAt to a local calendar YYYY-MM-DD, or null if missing/invalid. */
export function reviewAtLocalYmd(reviewAt: string | null | undefined): string | null {
  if (reviewAt == null) return null;
  const trimmed = reviewAt.trim();
  if (!trimmed) return null;
  // Date-only: treat as local civil date (avoid UTC parse shifting the day).
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return localYmd(d);
}

export function isCardDue(
  reviewAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  const ymd = reviewAtLocalYmd(reviewAt);
  if (!ymd) return false;
  return ymd <= localYmd(now);
}

export function cardSummary(
  card: Pick<ResearchCardDueRow, "whyWatch" | "question" | "symbol">,
): string {
  const why = card.whyWatch?.trim();
  if (why) return why;
  const q = card.question?.trim();
  if (q) return q;
  return card.symbol;
}

export function filterAndSortDueCards(
  cards: Array<
    Omit<ResearchCardDueRow, "reviewAt"> & { reviewAt: string | null | undefined }
  >,
  now: Date = new Date(),
): ResearchCardDueRow[] {
  const due: ResearchCardDueRow[] = [];
  for (const c of cards) {
    const ymd = reviewAtLocalYmd(c.reviewAt);
    if (!ymd || !isCardDue(ymd, now)) continue;
    due.push({
      id: c.id,
      symbol: c.symbol,
      assetType: c.assetType,
      whyWatch: c.whyWatch,
      question: c.question,
      reviewAt: ymd,
    });
  }
  due.sort((a, b) => a.reviewAt.localeCompare(b.reviewAt));
  return due;
}
