/**
 * Retired Node worker entry.
 * Production / local: `cd backend && uv run python -m app.worker`
 * Do not run this alongside the Python worker (duplicate alerts/fills).
 */
console.error(
  "[worker:node] retired — use `cd backend && uv run python -m app.worker`",
);
process.exit(1);
