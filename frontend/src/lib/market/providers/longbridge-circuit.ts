/**
 * When Longbridge OpenAPI Connect hangs (`socket/token`), every QuoteContext
 * create is serialized on a process-wide gate. A circuit keeps subsequent
 * attempts from stacking behind that hang so Futu/Finnhub can serve candles.
 */

let openUntilMs = 0;

const DEFAULT_COOLDOWN_MS = 60_000;

export function isLongbridgeCircuitOpen(now = Date.now()): boolean {
  return now < openUntilMs;
}

export function tripLongbridgeCircuit(
  cooldownMs = DEFAULT_COOLDOWN_MS,
  now = Date.now(),
): void {
  openUntilMs = Math.max(openUntilMs, now + cooldownMs);
}

export function resetLongbridgeCircuitForTest(): void {
  openUntilMs = 0;
}

/** Connect / bind / explicit attempt timeouts → open the circuit. */
export function shouldTripLongbridgeCircuit(message: string): boolean {
  return /connect|timeout|failed to bind|connections limitation/i.test(
    message,
  );
}
