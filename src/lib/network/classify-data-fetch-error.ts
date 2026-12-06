export type DataFetchKind =
  | "offline"
  | "credentials"
  | "timeout"
  | "generic";

type ErrShape = {
  code?: string;
  status?: number;
  message?: string;
  name?: string;
};

/** Map fetch/RQ failures to UI copy buckets (offline ≠ credentials ≠ timeout). */
export function classifyDataFetchError(
  err: unknown,
  online: boolean,
): DataFetchKind {
  if (!online) return "offline";
  const e = (err ?? {}) as ErrShape;
  if (
    e.code === "NO_CREDENTIALS" ||
    e.status === 503 ||
    /not configured|No market data providers/i.test(e.message ?? "")
  ) {
    return "credentials";
  }
  if (
    e.name === "TimeoutError" ||
    e.name === "AbortError" ||
    e.status === 408 ||
    e.status === 504 ||
    /timeout|timed out|Failed to fetch|NetworkError|network/i.test(
      e.message ?? "",
    )
  ) {
    return "timeout";
  }
  return "generic";
}
