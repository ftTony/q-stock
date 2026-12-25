/**
 * Corporate action types for chart markers.
 * Live data: FastAPI `/api/v1/corporate-events`.
 */

export type CorporateEventKind = "split" | "reverseSplit" | "exDividend";

export type CorporateEvent = {
  /** Ex-date, unix seconds (UTC midnight of the trading date). */
  time: number;
  kind: CorporateEventKind;
  /**
   * Price factor at the ex-date: 4 = 1拆4 (price ÷ 4), 0.2 = 5合1
   * (price × 5), 1.03 ≈ 除息幅度 3%.
   */
  factor: number;
  /** Human-readable detail from the source (e.g. "1股派息0.14USD"). */
  detail?: string;
};
