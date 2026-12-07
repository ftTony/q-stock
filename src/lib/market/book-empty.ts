/** Soft empty / expected broker gaps — not infra faults. */
export function isExpectedEmptyBookMessage(msg: string): boolean {
  return (
    /\bNo depth\b|\bNo trades\b|\bNo short data\b|\bNo capital data\b/i.test(
      msg,
    )
  );
}

/** Longbridge / Futu Connect failures — log server-side, never surface URLs in UI. */
export function isUpstreamConnectMessage(msg: string): boolean {
  return /client error \(Connect\)|error sending request for url/i.test(msg);
}

/** Empty market payload reason for REST clients (compatible with depth/trades). */
export type MarketEmptyReason = "empty_book" | "upstream";
