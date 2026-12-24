/**
 * Headless MCP handler smoke test (no Cursor host required).
 *
 * Usage:
 *   QSTOCK_MCP_USER_ID=<cuid> npx tsx scripts/mcp-smoke.ts
 *   npx tsx scripts/mcp-smoke.ts --expect-auth-fail
 */
import { envelopeText, okEnvelope } from "../src/mcp/envelope";
import { MCP_TOOL_NAMES } from "../src/mcp/tools/handlers";
import * as handlers from "../src/mcp/tools/handlers";

async function main() {
  const expectAuthFail = process.argv.includes("--expect-auth-fail");

  console.log("tools:", MCP_TOOL_NAMES.join(", "));
  const sample = okEnvelope({ ping: true });
  if (sample.source !== "q-stock" || !sample.disclaimer) {
    throw new Error("envelope broken");
  }
  JSON.parse(envelopeText({ ok: 1 }));

  if (expectAuthFail) {
    delete process.env.QSTOCK_MCP_USER_ID;
    try {
      await handlers.getStrategySummary({});
      throw new Error("expected auth failure");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/QSTOCK_MCP_USER_ID/.test(msg)) throw err;
      console.log("ok: auth fails without QSTOCK_MCP_USER_ID");
    }
    return;
  }

  if (!process.env.QSTOCK_MCP_USER_ID?.trim()) {
    console.error(
      "Set QSTOCK_MCP_USER_ID to a real user id, or run with --expect-auth-fail",
    );
    process.exit(2);
  }

  const strategy = await handlers.getStrategySummary({});
  const templates = strategy.templates ?? [];
  const mine = strategy.strategies ?? [];
  console.log(
    "get_strategy_summary:",
    `templates=${templates.length}`,
    `mine=${mine.length}`,
  );

  const paper = await handlers.getPaperSnapshot({ accountType: "cash" });
  console.log(
    "get_paper_snapshot:",
    `positions=${paper.positions.length}`,
    `todayOrders=${paper.todayOrders.length}`,
  );

  const processSummary = await handlers.getProcessSummary({ period: "day" });
  console.log(
    "get_process_summary:",
    `fills=${processSummary.summary.fillCount}`,
    `period=${processSummary.period}`,
  );

  if (mine[0]?.id) {
    const replay = await handlers.getReplaySummary({
      strategyId: mine[0].id,
    });
    console.log("get_replay_summary:", `replays=${replay.replays.length}`);
  } else {
    console.log("get_replay_summary: skipped (no personal strategy)");
  }

  try {
    const chart = await handlers.getChartFeatures({
      symbol: "AAPL",
      assetType: "stock",
    });
    console.log(
      "get_chart_features:",
      `bars=${chart.features.barCount}`,
      `structure=${chart.features.structure}`,
    );
  } catch (err) {
    console.warn(
      "get_chart_features: soft-fail (market data)",
      err instanceof Error ? err.message : err,
    );
  }

  console.log("mcp-smoke: OK");
}

main().catch((err) => {
  console.error("mcp-smoke: FAIL", err);
  process.exit(1);
});
