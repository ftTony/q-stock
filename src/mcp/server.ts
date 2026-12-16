import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createQStockMcpServer } from "@/mcp/create-server";

async function main() {
  const server = createQStockMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    "[q-stock-mcp] ready (stdio). Tools: get_chart_features, get_strategy_summary, get_replay_summary, get_paper_snapshot, get_process_summary",
  );
}

main().catch((err) => {
  console.error("[q-stock-mcp] fatal", err);
  process.exit(1);
});
