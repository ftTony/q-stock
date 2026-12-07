import { describe, expect, it } from "vitest";
import {
  isValidClientRequestId,
  newClientRequestId,
} from "@/lib/trading/client-request-id";

describe("client-request-id", () => {
  it("generates ids in the allowed length range", () => {
    const id = newClientRequestId();
    expect(isValidClientRequestId(id)).toBe(true);
  });

  it("rejects short or empty ids", () => {
    expect(isValidClientRequestId("")).toBe(false);
    expect(isValidClientRequestId("short")).toBe(false);
    expect(isValidClientRequestId(null)).toBe(false);
  });
});
