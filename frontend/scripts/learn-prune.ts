/**
 * Removes consolidated learn articles via Python CLI, then rebuilds snapshot.
 *
 *   npx tsx scripts/learn-prune.ts --dry
 *   npx tsx scripts/learn-prune.ts
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MERGED_LEARN_SLUGS } from "../src/lib/learn/merged-slugs";
import { runBackendCli } from "./run-backend-cli";

const dryRun = process.argv.includes("--dry");
const slugs = Object.keys(MERGED_LEARN_SLUGS);
const tmp = path.join(os.tmpdir(), `q-stock-learn-prune-${Date.now()}.json`);
fs.writeFileSync(tmp, JSON.stringify({ slugs }), "utf8");
try {
  const args = [tmp];
  if (dryRun) args.push("--dry");
  process.exitCode = runBackendCli("app.cli.learn_prune", args);
} finally {
  try {
    fs.unlinkSync(tmp);
  } catch {
    /* ignore */
  }
}
