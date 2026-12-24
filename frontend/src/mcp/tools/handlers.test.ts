import { describe, expect, it } from "vitest";
import { MCP_TOOL_NAMES } from "./handlers";

describe("mcp tool names", () => {
  it("exposes exactly five discipline tools", () => {
    expect([...MCP_TOOL_NAMES].sort()).toEqual(
      [
        "get_chart_features",
        "get_paper_snapshot",
        "get_process_summary",
        "get_replay_summary",
        "get_strategy_summary",
      ].sort(),
    );
  });
});
