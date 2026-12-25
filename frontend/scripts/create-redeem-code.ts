/**
 * Create a Pro redeem code (Python CLI).
 * Usage: npx tsx scripts/create-redeem-code.ts [CODE] [days] [maxRedemptions]
 */
import { runBackendCli } from "./run-backend-cli";

const args = process.argv.slice(2);
process.exitCode = runBackendCli("app.cli.create_redeem_code", args);
