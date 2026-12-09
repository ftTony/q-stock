/**
 * Must load before `next-auth/react`. That module captures `console.error` into
 * its logger at import time; patching later (useEffect) never reaches Auth.js.
 *
 * Soft-nav / HMR can make `/api/auth/*` return non-JSON; Auth.js then
 * `console.error(ClientFetchError)` and Next 15 shows a blocking overlay.
 *
 * Turbopack may also `console.error` a false-positive HMR pattern match on
 * large `messages/*.json` edits; that is not an app failure.
 */
function argText(arg: unknown): string {
  if (typeof arg === "string") return arg;
  if (arg && typeof arg === "object") {
    const err = arg as { message?: string; name?: string };
    return `${err.name ?? ""} ${err.message ?? ""}`;
  }
  return "";
}

function isAuthClientFetchNoise(args: unknown[]): boolean {
  for (const arg of args) {
    if (!arg) continue;
    if (typeof arg === "string") {
      if (
        arg.includes("ClientFetchError") ||
        arg.includes("ClientSessionError") ||
        arg.includes("errors.authjs.dev#autherror")
      ) {
        return true;
      }
      continue;
    }
    if (typeof arg === "object") {
      const err = arg as { name?: string; message?: string; type?: string };
      const name = err.name ?? "";
      const type = err.type ?? "";
      const message = err.message ?? "";
      if (
        name === "ClientFetchError" ||
        name === "ClientSessionError" ||
        type === "ClientFetchError" ||
        type === "AuthError" ||
        message.includes("ClientFetchError") ||
        message.includes("errors.authjs.dev#autherror")
      ) {
        return true;
      }
    }
  }
  return false;
}

function isTurbopackJsonHmrNoise(args: unknown[]): boolean {
  return args.some((arg) => {
    const text = argText(arg);
    return (
      text.includes("[Turbopack HMR] Expected module to match pattern") &&
      text.includes(".json")
    );
  });
}

if (typeof window !== "undefined") {
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (isAuthClientFetchNoise(args)) {
      console.warn("[auth] client fetch soft-failed (ignored)");
      return;
    }
    if (isTurbopackJsonHmrNoise(args)) {
      console.warn("[turbopack] json HMR pattern mismatch (ignored)");
      return;
    }
    original(...args);
  };
}

export {};
