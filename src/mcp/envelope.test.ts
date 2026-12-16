import { describe, expect, it } from "vitest";
import { envelopeText, MCP_SOURCE, okEnvelope } from "./envelope";
import { requireMcpUserId } from "./auth";
import { createRateLimiter } from "./rate-limit";

describe("mcp envelope", () => {
  it("wraps data with disclaimer asOf source", () => {
    const env = okEnvelope({ ok: true }, new Date("2026-12-14T00:00:00.000Z"));
    expect(env.source).toBe(MCP_SOURCE);
    expect(env.asOf).toBe("2026-12-14T00:00:00.000Z");
    expect(env.disclaimer).toMatch(/Not investment advice/);
    expect(env.data).toEqual({ ok: true });
    expect(JSON.parse(envelopeText({ a: 1 })).data.a).toBe(1);
  });
});

describe("mcp auth", () => {
  it("throws when user id missing", () => {
    const prev = process.env.QSTOCK_MCP_USER_ID;
    delete process.env.QSTOCK_MCP_USER_ID;
    expect(() => requireMcpUserId()).toThrow(/QSTOCK_MCP_USER_ID/);
    if (prev !== undefined) process.env.QSTOCK_MCP_USER_ID = prev;
  });

  it("returns trimmed user id", () => {
    const prev = process.env.QSTOCK_MCP_USER_ID;
    process.env.QSTOCK_MCP_USER_ID = "  user_1  ";
    expect(requireMcpUserId()).toBe("user_1");
    if (prev !== undefined) process.env.QSTOCK_MCP_USER_ID = prev;
    else delete process.env.QSTOCK_MCP_USER_ID;
  });
});

describe("mcp rate limit", () => {
  it("allows up to limit then throws", () => {
    const lim = createRateLimiter({ limit: 2, windowMs: 60_000 });
    lim.check();
    lim.check();
    expect(() => lim.check()).toThrow(/rate limit/i);
  });
});
