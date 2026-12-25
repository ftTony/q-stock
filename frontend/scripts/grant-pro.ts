/**
 * Grant Pro to a user by email (Python CLI).
 * Usage: npx tsx scripts/grant-pro.ts user@example.com 30
 */
import { runBackendCli } from "./run-backend-cli";

const email = process.argv[2]?.trim();
const days = process.argv[3]?.trim() || "30";
if (!email) {
  console.error("Usage: npx tsx scripts/grant-pro.ts <email> [days]");
  process.exit(1);
}

process.exitCode = runBackendCli("app.cli.grant_pro", [email, days]);
