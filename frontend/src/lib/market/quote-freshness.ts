export type QuoteFeedStatus = "live" | "delayed" | "offline";

export type QuoteFreshnessOptions = {
  quoteTimestamp?: number;
  lastValidRxAt?: number;
  now?: number;
  online?: boolean;
  wsConnected?: boolean;
  wsPush?: boolean;
  wsDegraded?: boolean;
};

export function quoteTimestampMs(timestamp: number): number {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 0;
  return timestamp > 1e12 ? timestamp : timestamp * 1000;
}

export function classifyQuoteFreshness(
  opts: QuoteFreshnessOptions,
): QuoteFeedStatus {
  if (opts.online === false) return "offline";

  const now = opts.now ?? Date.now();
  const receipt = opts.lastValidRxAt ?? 0;
  if (
    opts.wsConnected !== true ||
    opts.wsPush !== true ||
    opts.wsDegraded === true
  ) {
    if (receipt <= 0) return "delayed";
  }

  if (receipt <= 0) {
    const timestampMs = opts.quoteTimestamp
      ? quoteTimestampMs(opts.quoteTimestamp)
      : 0;
    if (timestampMs <= 0) return "delayed";
    const quoteAgeMs = Math.max(0, now - timestampMs);
    return quoteAgeMs > 5 * 60_000 ? "delayed" : "delayed";
  }

  const pushHealthy =
    opts.wsConnected === true &&
    opts.wsPush === true &&
    opts.wsDegraded !== true;
  const receiptAgeMs = Math.max(0, now - receipt);
  if (pushHealthy && receiptAgeMs <= 60_000) return "live";
  return "delayed";
}
