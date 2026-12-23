import type { JobKind } from "@/lib/jobs/types";

export type TickJobsOptions = {
  /** Max strategy replay jobs per tick (1GB host: keep small). */
  strategyReplayLimit?: number;
  /** Max lab basket/compare jobs per tick. */
  strategyLabLimit?: number;
  /** Restrict to a subset of kinds (default: all registered). */
  kinds?: JobKind[];
  /**
   * @deprecated Strategy replay/lab drain moved to Python Worker
   * (`services/api` `app.strategy.jobs`). Set true only for emergency fallback.
   */
  forceTsStrategyDrain?: boolean;
};

export type TickJobsResult = {
  strategyReplay: number;
  strategyLab: number;
};

/**
 * Worker entry: drain a small batch of background jobs.
 * Strategy replay / lab / mining compute runs on the Python Worker by default.
 */
export async function tickJobs(
  options: TickJobsOptions = {},
): Promise<TickJobsResult> {
  const kinds = new Set(
    options.kinds ?? (["strategy_replay", "strategy_lab"] as JobKind[]),
  );
  let strategyReplay = 0;
  let strategyLab = 0;

  if (!options.forceTsStrategyDrain) {
    // Python Worker owns strategy_replay / strategy_lab / mining.
    return { strategyReplay: 0, strategyLab: 0 };
  }

  const { tickStrategyReplays } = await import("@/lib/strategy/run-replay-job");
  const { tickStrategyLabReports } = await import(
    "@/lib/strategy/run-lab-report"
  );

  if (kinds.has("strategy_replay")) {
    strategyReplay = await tickStrategyReplays(
      options.strategyReplayLimit ?? 2,
    );
  }
  if (kinds.has("strategy_lab")) {
    strategyLab = await tickStrategyLabReports(options.strategyLabLimit ?? 1);
  }
  return { strategyReplay, strategyLab };
}
