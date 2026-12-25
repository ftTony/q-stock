/**
 * Spawn `uv run python -m app.cli.<module> ...` from frontend/ (npm scripts cwd).
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Prefer cwd=frontend (npm scripts); fall back if invoked from repo root. */
export function resolveBackendRoot(): string {
  const fromFrontend = path.resolve(process.cwd(), "../backend");
  const fromRoot = path.resolve(process.cwd(), "backend");
  if (fs.existsSync(path.join(fromFrontend, "pyproject.toml"))) return fromFrontend;
  if (fs.existsSync(path.join(fromRoot, "pyproject.toml"))) return fromRoot;
  return fromFrontend;
}

export function runBackendCli(module: string, args: string[]): number {
  const cwd = resolveBackendRoot();
  const r = spawnSync("uv", ["run", "python", "-m", module, ...args], {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
  });
  if (r.error) {
    console.error(r.error);
    return 1;
  }
  return r.status ?? 1;
}
