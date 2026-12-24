import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { requireMcpUserId } from "@/mcp/auth";
import { envelopeText, errorText } from "@/mcp/envelope";
import { createRateLimiter } from "@/mcp/rate-limit";
import * as handlers from "@/mcp/tools/handlers";

const rate = createRateLimiter();

function toolResult(payload: unknown) {
  return {
    content: [{ type: "text" as const, text: envelopeText(payload) }],
  };
}

function toolError(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: errorText(message) }],
  };
}

function rateKey(): string {
  try {
    return requireMcpUserId();
  } catch {
    return "_anon";
  }
}

async function guarded<T>(fn: () => Promise<T>) {
  try {
    rate.check(rateKey());
    return toolResult(await fn());
  } catch (err) {
    return toolError(err);
  }
}

const assetTypeSchema = z.enum(["stock", "hk", "crypto", "cn"]);

/** Shared MCP tool factory for stdio and hosted Streamable HTTP. */
export function createQStockMcpServer() {
  const server = new McpServer({
    name: "q-stock",
    version: "0.2.0",
  });

  server.registerTool(
    "get_chart_features",
    {
      description:
        "Bounded K-line structure features for a symbol (levels, RSI/MACD, compact recent bars). Not a full quote/news feed.",
      inputSchema: {
        symbol: z.string().min(1),
        assetType: assetTypeSchema,
        fromMs: z.number().finite().optional(),
        toMs: z.number().finite().optional(),
      },
    },
    async (args) =>
      guarded(() =>
        handlers.getChartFeatures({
          symbol: args.symbol,
          assetType: args.assetType,
          fromMs: args.fromMs,
          toMs: args.toMs,
        }),
      ),
  );

  server.registerTool(
    "get_strategy_summary",
    {
      description:
        "List or fetch the user's trading rules / templates (summary). Auth: hosted Bearer or local QSTOCK_MCP_USER_ID.",
      inputSchema: {
        strategyId: z.string().min(1).optional(),
        locale: z.string().min(2).max(16).optional(),
      },
    },
    async (args) =>
      guarded(() =>
        handlers.getStrategySummary({
          strategyId: args.strategyId,
          locale: args.locale,
        }),
      ),
  );

  server.registerTool(
    "get_replay_summary",
    {
      description:
        "Recent strategy replay cost stats (return, max drawdown, trade count) for a rule.",
      inputSchema: {
        strategyId: z.string().min(1),
        symbol: z.string().min(1).optional(),
      },
    },
    async (args) =>
      guarded(() =>
        handlers.getReplaySummary({
          strategyId: args.strategyId,
          symbol: args.symbol,
        }),
      ),
  );

  server.registerTool(
    "get_paper_snapshot",
    {
      description:
        "Read-only paper trading snapshot (cash, positions, today's orders). Does not place orders.",
      inputSchema: {
        accountType: z.enum(["cash", "margin"]).optional(),
      },
    },
    async (args) =>
      guarded(() =>
        handlers.getPaperSnapshot({ accountType: args.accountType }),
      ),
  );

  server.registerTool(
    "get_process_summary",
    {
      description:
        "Day/week process-discipline summary (fills, tagging, deviations).",
      inputSchema: {
        period: z.enum(["day", "week"]).optional(),
      },
    },
    async (args) =>
      guarded(() =>
        handlers.getProcessSummary({ period: args.period }),
      ),
  );

  return server;
}
