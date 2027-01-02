import { describe, expect, it } from "vitest";
import { coerceErrorText, replayErrorMessage } from "./replay-errors";

const t = (key: string, values?: Record<string, string | number | Date>) => {
  if (key === "replayDailyLimit") {
    return `limit ${values?.used}/${values?.limit}`;
  }
  if (key === "replayQueued") return "queued";
  if (key === "replayFailed") return "failed";
  return key;
};

describe("replayErrorMessage", () => {
  it("maps daily_limit with flat fields", () => {
    expect(
      replayErrorMessage({ code: "daily_limit", used: 3, limit: 20 }, t),
    ).toBe("limit 3/20");
  });

  it("extracts message from FastAPI nested error object", () => {
    expect(
      replayErrorMessage(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Not authenticated",
            details: {},
          },
        },
        t,
      ),
    ).toBe("Not authenticated");
  });

  it("never returns a non-string", () => {
    const msg = replayErrorMessage(
      {
        error: {
          code: "X",
          message: "ok",
          details: {},
        },
      },
      t,
    );
    expect(typeof msg).toBe("string");
  });

  it("falls back when nested object has no message", () => {
    expect(
      replayErrorMessage({ error: { code: "X", details: {} } as never }, t),
    ).toBe("failed");
  });
});

describe("coerceErrorText", () => {
  it("reads nested FastAPI error shape", () => {
    expect(
      coerceErrorText({
        code: "X",
        message: "boom",
        details: {},
      }),
    ).toBe("boom");
  });

  it("returns fallback for empty object", () => {
    expect(coerceErrorText({}, "n/a")).toBe("n/a");
  });
});
