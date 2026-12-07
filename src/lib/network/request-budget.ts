export const REQUEST_BUDGET_LIMIT = 4;

let active = 0;
type Waiter = { run: () => void; cancel: () => void };
const waiters: Waiter[] = [];

function drainWaiters(): void {
  while (active < REQUEST_BUDGET_LIMIT && waiters.length) {
    const waiter = waiters.shift();
    waiter?.run();
  }
}

export function networkRetryDelayMs(attempt: number): number {
  return Math.min(8000, 1000 * 2 ** Math.max(0, attempt));
}

export function resetRequestBudgetForTest(): void {
  active = 0;
  waiters.splice(0);
}

export function acquireRequestBudget<T>(
  operation: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }

  return new Promise<T>((resolve, reject) => {
    const start = () => {
      if (signal?.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      active += 1;
      void operation().then(resolve, reject).finally(() => {
        active -= 1;
        drainWaiters();
      });
    };
    const waiter: Waiter = {
      run: start,
      cancel: () => reject(new DOMException("Aborted", "AbortError")),
    };
    waiters.push(waiter);
    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          const index = waiters.indexOf(waiter);
          if (index >= 0) {
            waiters.splice(index, 1);
            waiter.cancel();
          }
        },
        { once: true },
      );
    }
    drainWaiters();
  });
}
