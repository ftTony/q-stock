/**
 * Browser Worker: compile + run user indicator scripts off the main thread.
 */
import {
  compileUserIndicatorSource,
  validateUserIndicatorSource,
  type UserBar,
} from "@/components/charts/indicators/chart-user-indicator-runtime";
import type {
  UserIndicatorRequest,
  UserIndicatorResponse,
} from "@/components/charts/indicators/user-indicator-protocol";

type WorkerScope = {
  onmessage: ((event: MessageEvent<UserIndicatorRequest>) => void) | null;
  postMessage: (message: UserIndicatorResponse) => void;
};

const scope = self as unknown as WorkerScope;

scope.onmessage = (event) => {
  const msg = event.data;
  try {
    if (msg.kind === "validate") {
      const result = validateUserIndicatorSource(msg.source);
      if (!result.ok) {
        scope.postMessage({
          id: msg.id,
          kind: "validate",
          ok: false,
          error: result.error ?? "validate failed",
          line: result.line,
          column: result.column,
        });
        return;
      }
      scope.postMessage({ id: msg.id, kind: "validate", ok: true });
      return;
    }

    const compiled = compileUserIndicatorSource(msg.source);
    const rows = compiled.calcUnbounded(msg.bars as UserBar[]);
    scope.postMessage({ id: msg.id, kind: "calc", ok: true, rows });
  } catch (e) {
    scope.postMessage({
      id: msg.id,
      kind: msg.kind,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    });
  }
};
