import type { AccountType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ensureAccount, accrueInterest } from "@/lib/trading/account";
import { TradingError } from "@/lib/trading/errors";
import { adjustWalletInTx, getWalletBalance } from "@/lib/trading/wallets";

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

export async function repayUsdDebt(input: {
  userId: string;
  accountType: AccountType;
  amount: number;
}): Promise<{ repaid: number; borrowedBalance: number }> {
  if (input.accountType !== "margin") {
    throw new TradingError("Repay is margin-only", "INVALID_ACCOUNT");
  }
  const account = await ensureAccount(input.userId, "margin");

  return prisma.$transaction(async (tx) => {
    const fresh = await tx.paperAccount.findUniqueOrThrow({
      where: { id: account.id },
    });
    const interest = await accrueInterest(
      "margin",
      Number(fresh.borrowedBalance),
      Number(fresh.interestAccrued),
      fresh.interestAccruedAt,
    );
    const usdWallet = await getWalletBalance(account.id, "USD", tx);
    const plan = computeRepayUsd({
      amount: input.amount,
      usdWallet,
      borrowed: Number(fresh.borrowedBalance),
    });
    if (plan.repaid <= 0) {
      throw new TradingError("Nothing to repay", "INVALID_REPAY");
    }
    await adjustWalletInTx(tx, account.id, "USD", -plan.repaid);
    await tx.paperAccount.update({
      where: { id: account.id },
      data: {
        borrowedBalance: plan.borrowedBalance,
        cashBalance: plan.usdWallet,
        interestAccrued: interest.interestAccrued,
        interestAccruedAt: interest.interestAccruedAt,
      },
    });
    return { repaid: plan.repaid, borrowedBalance: plan.borrowedBalance };
  });
}
