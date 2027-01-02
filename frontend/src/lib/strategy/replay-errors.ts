/** Map strategy replay API error payloads to i18n message keys / values. */

export type ReplayApiError = {
  code?: string;
  /** Legacy string, or FastAPI `{ code, message, details }` nest. */
  error?: string | { code?: string; message?: string; details?: unknown };
  message?: string;
  used?: number;
  limit?: number;
  details?: { used?: number; limit?: number };
};

type TranslateFn = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;

function nestedError(
  data: ReplayApiError | null | undefined,
): { code?: string; message?: string; details?: unknown } | null {
  if (!data?.error || typeof data.error !== "object") return null;
  return data.error;
}

/** Always a string — never an error object (React cannot render those). */
export function coerceErrorText(
  value: unknown,
  fallback = "",
): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const o = value as { message?: unknown; error?: unknown };
    if (typeof o.message === "string" && o.message) return o.message;
    if (typeof o.error === "string" && o.error) return o.error;
    if (o.error && typeof o.error === "object") {
      const nested = o.error as { message?: unknown };
      if (typeof nested.message === "string" && nested.message) {
        return nested.message;
      }
    }
  }
  return fallback;
}

export function replayErrorMessage(
  data: ReplayApiError | null | undefined,
  t: TranslateFn,
  fallbackKey = "replayFailed",
): string {
  const nested = nestedError(data);
  const code = data?.code ?? nested?.code;
  const details =
    data?.details ??
    (nested?.details && typeof nested.details === "object"
      ? (nested.details as { used?: number; limit?: number })
      : undefined);
  const used = data?.used ?? details?.used ?? 0;
  const limit = data?.limit ?? details?.limit ?? 20;

  if (code === "daily_limit") {
    return t("replayDailyLimit", { used, limit });
  }
  if (code === "queued") {
    return t("replayQueued");
  }

  const text =
    (typeof data?.error === "string" && data.error) ||
    (typeof nested?.message === "string" && nested.message) ||
    (typeof data?.message === "string" && data.message) ||
    "";
  return text || t(fallbackKey);
}
