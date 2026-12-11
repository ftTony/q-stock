/**
 * Register custom classic indicators once (idempotent).
 */

import { registerCustomIndicatorsPartA } from "@/components/charts/indicators/chart-custom-indicators-part-a";
import { registerCustomIndicatorsPartB } from "@/components/charts/indicators/chart-custom-indicators-part-b";
import { registerCustomIndicatorsPartC } from "@/components/charts/indicators/chart-custom-indicators-part-c";
import { registerCustomIndicatorsPartD } from "@/components/charts/indicators/chart-custom-indicators-part-d";
import { registerCustomIndicatorsPartE } from "@/components/charts/indicators/chart-custom-indicators-part-e";
import { registerCustomIndicatorsPartF } from "@/components/charts/indicators/chart-custom-indicators-part-f";
import { registerCustomIndicatorsPartG } from "@/components/charts/indicators/chart-custom-indicators-part-g";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

let registered = false;

/** Idempotent registration of custom engine templates. */
export function ensureCustomIndicators(registerIndicator: RegisterIndicator) {
  if (registered) return;
  registered = true;
  registerCustomIndicatorsPartA(registerIndicator);
  registerCustomIndicatorsPartB(registerIndicator);
  registerCustomIndicatorsPartC(registerIndicator);
  registerCustomIndicatorsPartD(registerIndicator);
  registerCustomIndicatorsPartE(registerIndicator);
  registerCustomIndicatorsPartF(registerIndicator);
  registerCustomIndicatorsPartG(registerIndicator);
}

/** Test helper — reset the once-flag between vitest cases. */
export function resetCustomIndicatorsForTests() {
  registered = false;
}
