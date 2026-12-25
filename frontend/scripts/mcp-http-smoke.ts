/**
 * Smoke: hosted MCP Streamable HTTP sidecar — 401 without token, tools/list with token.
 *
 * Usage:
 *   npm run mcp:http   # terminal 1
 *   MCP_HTTP_URL=http://127.0.0.1:3002 \
 *   QSTOCK_MCP_TOKEN=qsk_mcp_... \
 *   npx tsx scripts/mcp-http-smoke.ts
 */
const url =
  process.env.MCP_HTTP_URL?.trim() || "http://127.0.0.1:3002";
const token = process.env.QSTOCK_MCP_TOKEN?.trim() || "";

async function postJson(body: unknown, bearer?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text };
}

async function main() {
  const unauth = await postJson({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "mcp-http-smoke", version: "0.1.0" },
    },
  });
  if (unauth.status !== 401) {
    console.error("expected 401 without token, got", unauth.status, unauth.text);
    process.exit(1);
  }
  console.log("ok: 401 without Bearer");

  if (!token) {
    console.log(
      "skip: set QSTOCK_MCP_TOKEN to also verify tools/list (create one in Settings).",
    );
    return;
  }

  const init = await postJson(
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "mcp-http-smoke", version: "0.1.0" },
      },
    },
    token,
  );
  if (init.status >= 400) {
    console.error("initialize failed", init.status, init.text);
    process.exit(1);
  }
  console.log("ok: initialize", init.status);

  const listed = await postJson(
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    },
    token,
  );
  if (listed.status >= 400) {
    console.error("tools/list failed", listed.status, listed.text);
    process.exit(1);
  }
  const names = [
    "get_chart_features",
    "get_strategy_summary",
    "get_replay_summary",
    "get_paper_snapshot",
    "get_process_summary",
  ];
  for (const n of names) {
    if (!listed.text.includes(n)) {
      console.error("missing tool in response:", n, listed.text.slice(0, 500));
      process.exit(1);
    }
  }
  console.log("ok: tools/list includes 5 discipline tools");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
