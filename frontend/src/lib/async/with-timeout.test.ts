import { describe, expect, it } from "vitest";
import { withTimeout } from "@/lib/async/with-timeout";

describe("withTimeout", () => {
  it("resolves when the promise wins the race", async () => {
    await expect(withTimeout(Promise.resolve(7), 50, "slow")).resolves.toBe(7);
  });

  it("rejects with the label when time runs out", async () => {
    await expect(
      withTimeout(new Promise(() => {}), 20, "candle timeout"),
    ).rejects.toThrow("candle timeout");
  });
});
