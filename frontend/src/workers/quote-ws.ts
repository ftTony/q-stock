/**
 * Retired Node quote-ws entry.
 * Quotes WebSocket is served by the Python worker (`QUOTE_WS_PORT`, default 3001).
 */
console.error(
  "[quote-ws:node] retired — use `cd backend && uv run python -m app.worker`",
);
process.exit(1);
