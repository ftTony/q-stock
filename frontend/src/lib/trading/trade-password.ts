/** Trade PIN is a 6-digit numeric code. */
export const TRADE_PIN_LENGTH = 6;

export function isValidTradePin(pin: string): boolean {
  return new RegExp(`^\\d{${TRADE_PIN_LENGTH}}$`).test(pin);
}
