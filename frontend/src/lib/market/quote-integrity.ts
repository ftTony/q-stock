import type { Quote } from "@/lib/types";

export type QuoteIngress = "ws" | "rest" | "cache";

export type QuoteValidation =
  | { accepted: true; quote: Quote }
  | {
      accepted: false;
      reason: "older" | "future" | "invalid" | "symbol" | "anomaly";
    };

export function quoteTimestampSeconds(timestamp: number): number {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 0;
  return timestamp > 1e12 ? Math.floor(timestamp / 1000) : Math.floor(timestamp);
}

export function validateQuoteIngress(
  incoming: Quote,
  previous: Quote | null,
  ingress: QuoteIngress,
  now = Date.now(),
): QuoteValidation {
  if (
    !incoming.symbol ||
    !incoming.assetType ||
    (previous &&
      (incoming.symbol.toUpperCase() !== previous.symbol.toUpperCase() ||
        incoming.assetType !== previous.assetType))
  ) {
    return { accepted: false, reason: "symbol" };
  }
  if (
    !Number.isFinite(incoming.price) ||
    incoming.price <= 0 ||
    !Number.isFinite(incoming.timestamp)
  ) {
    return { accepted: false, reason: "invalid" };
  }

  const timestamp = quoteTimestampSeconds(incoming.timestamp);
  const nowSeconds = Math.floor(now / 1000);
  if (timestamp > nowSeconds + 300) {
    return { accepted: false, reason: "future" };
  }
  if (previous) {
    const previousTimestamp = quoteTimestampSeconds(previous.timestamp);
    if (timestamp < previousTimestamp) {
      return { accepted: false, reason: "older" };
    }
  }

  if (
    incoming.activeSession !== "pre" &&
    incoming.activeSession !== "post" &&
    incoming.activeSession !== "overnight" &&
    incoming.previousClose > 0 &&
    Math.abs(incoming.price - incoming.previousClose) /
      incoming.previousClose >
      0.5
  ) {
    return { accepted: false, reason: "anomaly" };
  }

  return {
    accepted: true,
    quote: { ...incoming, timestamp, quoteSource: ingress },
  };
}

export function mergeQuoteIntegrity(
  previous: Quote | null,
  incoming: Quote,
  ingress: QuoteIngress,
  now = Date.now(),
): Quote | null {
  const validation = validateQuoteIngress(incoming, previous, ingress, now);
  if (!validation.accepted) return previous;

  const next = validation.quote;
  if (!previous) return next;
  const previousTimestamp = quoteTimestampSeconds(previous.timestamp);
  const nextTimestamp = quoteTimestampSeconds(next.timestamp);

  if (nextTimestamp < previousTimestamp) return previous;
  if (nextTimestamp === previousTimestamp) {
    if (ingress === "cache" || ingress === "rest") {
      if (previous.quoteSource === "ws") return previous;
    }
  }

  return {
    ...previous,
    ...next,
    preMarket: next.preMarket ?? previous.preMarket,
    postMarket: next.postMarket ?? previous.postMarket,
    overnight: next.overnight ?? previous.overnight,
    regularSession: next.regularSession ?? previous.regularSession,
  };
}
