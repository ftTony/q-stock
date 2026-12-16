import { afterEach, describe, expect, it } from "vitest";
import {
  requireMcpUserId,
  runWithMcpUserId,
  runWithMcpUserIdAsync,
} from "@/mcp/auth";

const ENV_KEY = "QSTOCK_MCP_USER_ID";

afterEach(() => {
  delete process.env[ENV_KEY];
});

describe("mcp auth", () => {
  it("reads env for stdio", () => {
    process.env[ENV_KEY] = "user_env_1";
    expect(requireMcpUserId()).toBe("user_env_1");
  });

  it("prefers ALS over env", () => {
    process.env[ENV_KEY] = "user_env_1";
    expect(runWithMcpUserId("user_http", () => requireMcpUserId())).toBe(
      "user_http",
    );
  });

  it("async ALS works across await", async () => {
    const id = await runWithMcpUserIdAsync("user_async", async () => {
      await Promise.resolve();
      return requireMcpUserId();
    });
    expect(id).toBe("user_async");
  });

  it("throws when neither ALS nor env", () => {
    expect(() => requireMcpUserId()).toThrow(/not authenticated/i);
  });
});
