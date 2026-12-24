import { describe, expect, it } from "vitest";
import {
  generateMcpTokenPlaintext,
  hashMcpToken,
  mcpTokenPrefix,
  parseBearerAuthorization,
} from "@/lib/mcp/token";

describe("mcp token helpers", () => {
  it("generates qsk_mcp_ plaintext with stable hash", () => {
    const a = generateMcpTokenPlaintext();
    expect(a.startsWith("qsk_mcp_")).toBe(true);
    expect(hashMcpToken(a)).toBe(hashMcpToken(a));
    expect(hashMcpToken(a)).not.toBe(hashMcpToken(`${a}x`));
  });

  it("prefix is non-secret slice", () => {
    const t = "qsk_mcp_abcdefghijklmnop";
    expect(mcpTokenPrefix(t)).toBe("qsk_mcp_abcdefgh");
  });

  it("parses Bearer header", () => {
    expect(parseBearerAuthorization("Bearer abc")).toBe("abc");
    expect(parseBearerAuthorization("bearer xyz")).toBe("xyz");
    expect(parseBearerAuthorization("Basic abc")).toBeNull();
    expect(parseBearerAuthorization(null)).toBeNull();
  });
});
