import { describe, expect, it, vi } from "vitest";
import {
  acquireRequestBudget,
  networkRetryDelayMs,
  resetRequestBudgetForTest,
} from "@/lib/network/request-budget";

describe("network request budget", () => {
  it("caps backoff at 8 seconds", () => {
    expect([0, 1, 2, 3, 10].map(networkRetryDelayMs)).toEqual([
      1000,
      2000,
      4000,
      8000,
      8000,
    ]);
  });

  it("allows at most four in-flight operations", async () => {
    resetRequestBudgetForTest();
    let active = 0;
    let maxActive = 0;
    let started = 0;
    const resolvers: Array<() => void> = [];

    const jobs = Array.from({ length: 8 }, () =>
      acquireRequestBudget(
        () =>
          new Promise<void>((resolve) => {
            active += 1;
            started += 1;
            maxActive = Math.max(maxActive, active);
            resolvers.push(() => {
              active -= 1;
              resolve();
            });
          }),
      ),
    );

    await vi.waitFor(() => expect(resolvers.length).toBe(4));
    resolvers.splice(0).forEach((resolve) => resolve());
    await vi.waitFor(() => expect(started).toBe(8));
    resolvers.splice(0).forEach((resolve) => resolve());
    await Promise.all(jobs);
    expect(maxActive).toBe(4);
  });

  it("rejects an aborted queued request immediately", async () => {
    resetRequestBudgetForTest();
    const blockers = Array.from({ length: 4 }, () =>
      acquireRequestBudget(
        () => new Promise<void>((resolve) => setTimeout(resolve, 50)),
      ),
    );
    const controller = new AbortController();
    const queued = acquireRequestBudget(
      () => Promise.resolve(),
      controller.signal,
    );
    controller.abort();
    await expect(queued).rejects.toMatchObject({ name: "AbortError" });
    await Promise.all(blockers);
  });
});
