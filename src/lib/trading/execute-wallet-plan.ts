import type { AccountType } from "@prisma/client";
import type { PaperCurrency } from "@/lib/trading/currencies";
import { TradingError } from "@/lib/trading/errors";

export function planBuyWalletDelta(params: {
  accountType: AccountType;
  quoteCurrency: PaperCurrency;
  quoteWallet: number;
  usdWallet: number;
  notional: number;
  borrowed: number;
}): { walletDelta: number; borrowDelta: number; borrowedAfter: number } {
  const { accountType, quoteCurrency, quoteWallet, notional, borrowed } =
    params;

  if (quoteCurrency !== "USD") {
    if (accountType === "cash" || accountType === "margin") {
      if (quoteWallet + 1e-8 < notional) {
        throw new TradingError(
          "Insufficient quote-currency cash",
          "INSUFFICIENT_CURRENCY",
        );
      }
      return {
        walletDelta: -notional,
        borrowDelta: 0,
        borrowedAfter: borrowed,
      };
    }
  }

  // USD buys: cash book cannot borrow; margin uses cash then borrow.
  if (accountType === "cash" && quoteWallet + 1e-8 < notional) {
    throw new TradingError("Insufficient cash", "INSUFFICIENT_CASH");
  }
  const cashUse = Math.min(quoteWallet, notional);
  const borrowDelta =
    accountType === "margin" ? Math.max(0, notional - cashUse) : 0;
  return {
    walletDelta: -cashUse,
    borrowDelta,
    borrowedAfter: borrowed + borrowDelta,
  };
}

export function planSellWalletDelta(params: {
  quoteCurrency: PaperCurrency;
  notional: number;
  borrowed: number;
}): { walletDelta: number; borrowDelta: number; borrowedAfter: number } {
  // Spec: never auto-repay on sell; credit quote wallet in full.
  return {
    walletDelta: params.notional,
    borrowDelta: 0,
    borrowedAfter: params.borrowed,
  };
}
