import { TradingError } from "@/lib/trading/errors";

export function computeRepayUsd(params: {
  amount: number;
  usdWallet: number;
  borrowed: number;
}): { repaid: number; borrowedBalance: number; usdWallet: number } {
  const { amount, usdWallet, borrowed } = params;
  if (!(amount > 0) || !Number.isFinite(amount)) {
    throw new TradingError("Invalid repay amount", "INVALID_REPAY");
  }
  const repaid = Math.min(amount, usdWallet, borrowed);
  return {
    repaid,
    borrowedBalance: borrowed - repaid,
    usdWallet: usdWallet - repaid,
  };
}
