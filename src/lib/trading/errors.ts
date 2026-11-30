export class TradingError extends Error {
  constructor(
    message: string,
    public code: string = "TRADING_ERROR",
  ) {
    super(message);
    this.name = "TradingError";
  }
}
