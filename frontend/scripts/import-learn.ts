/**
 * Learn import/seed via Python CLI (no Prisma).
 * Usage:
 *   npx tsx scripts/import-learn.ts --seed
 *   npx tsx scripts/import-learn.ts path/to/batch.json
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LEARN_ARTICLES_SEED } from "../src/lib/learn/articles";
import { runBackendCli } from "./run-backend-cli";

function seedPayload() {
  return LEARN_ARTICLES_SEED.map((a, i) => ({
    slug: a.slug,
    category: a.category,
    ctaHref: a.ctaHref,
    status: "published" as const,
    sortOrder: i,
    title: a.title,
    summary: a.summary,
    paragraphs: a.paragraphs,
    ...(a.sections ? { sections: a.sections } : {}),
    ...(a.faq ? { faq: a.faq } : {}),
    ...(a.links ? { links: a.links } : {}),
    ...(a.sourceNote ? { sourceNote: a.sourceNote } : {}),
    ...(a.author ? { author: a.author } : {}),
  }));
}

function main() {
  const arg = process.argv[2];
  if (!arg || arg === "--seed") {
    const tmp = path.join(
      os.tmpdir(),
      `q-stock-learn-seed-${Date.now()}.json`,
    );
    fs.writeFileSync(tmp, JSON.stringify(seedPayload()), "utf8");
    try {
      console.info("[learn] seeding from TS via Python CLI…");
      process.exitCode = runBackendCli("app.cli.learn_import", [tmp]);
    } finally {
      try {
        fs.unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
    return;
  }

  const abs = path.resolve(arg);
  if (!fs.existsSync(abs)) {
    console.error("file not found:", abs);
    process.exitCode = 1;
    return;
  }
  process.exitCode = runBackendCli("app.cli.learn_import", [abs]);
}

main();
