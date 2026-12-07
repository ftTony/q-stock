/** Client-generated idempotency key for place-order (UUID). */
export function newClientRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `cr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function isValidClientRequestId(id: unknown): id is string {
  return typeof id === "string" && id.length >= 8 && id.length <= 64;
}
