import type { AccountType } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  ensureAccount,
  accrueInterest,
} from "@/lib/trading/account";
import {
  isUsdHubPair,
  type PaperCurrency,
} from "@/lib/trading/currencies";
import { TradingError } from "@/lib/trading/errors";
import { resolveTeachingRate } from "@/lib/trading/fx-rates";
import { accountMetrics } from "@/lib/trading/margin";
import {
  adjustWalletInTx,
  ensureWalletsForAccount,
  getWalletBalance,
  listWalletBalances,
} from "@/lib/trading/wallets";

export function computeFxAmounts(
  fromAmount: number,
  rate: number,
): { fromAmount: number; toAmount: number } {
  if (!(fromAmount > 0) || !Number.isFinite(fromAmount)) {
    throw new TradingError("Invalid FX amount", "INVALID_FX_AMOUNT");
  }
  if (!(rate > 0)) {
    throw new TradingError("Invalid FX rate", "NO_FX_RATE");
  }
  return { fromAmount, toAmount: fromAmount * rate };
}

export function computeFxBorrowDelta(params: {
  accountType: AccountType;
  from: PaperCurrency;
  usdWallet: number;
  fromAmount: number;
  buyingPowerUsd: number;
}): number {
  const { accountType, from, usdWallet, fromAmount, buyingPowerUsd } = params;
  if (from !== "USD") return 0;
  const shortfall = Math.max(0, fromAmount - usdWallet);
  if (shortfall <= 1e-8) return 0;
  if (accountType !== "margin") {
    throw new TradingError("Insufficient cash", "INSUFFICIENT_CASH");
  }
  if (buyingPowerUsd + 1e-8 < shortfall) {
    throw new TradingError("Insufficient buying power for FX", "INSUFFICIENT_CASH");
  }
  return shortfall;
}

export async function convertFx(input: {
  userId: string;
  accountType: AccountType;
  from: PaperCurrency;
  to: PaperCurrency;
  fromAmount: number;
}): Promise<{
  fromAmount: number;
  toAmount: number;
  rate: number;
  rateAsOf: string;
  borrowedUsdDelta: number;
}> {
  if (!isUsdHubPair(input.from, input.to)) {
    throw new TradingError("FX pair must cross USD", "INVALID_FX_PAIR");
  }

  const account = await ensureAccount(input.userId, input.accountType);
  await ensureWalletsForAccount(account.id);

  const quote = await resolveTeachingRate(input.from, input.to);
  const amounts = computeFxAmounts(input.fromAmount, quote.rate);

  return prisma.$transaction(async (tx) => {
    const fresh = await tx.paperAccount.findUniqueOrThrow({
      where: { id: account.id },
    });
    const interest = await accrueInterest(
      fresh.accountType,
      Number(fresh.borrowedBalance),
      Number(fresh.interestAccrued),
      fresh.interestAccruedAt,
    );

    const wallets = await listWalletBalances(account.id, tx);
    const {
      loadUsdCrossRates,
      positionNotionalReportingUsd,
      sumWalletsInReportingUsd,
    } = await import("@/lib/trading/reporting-equity");
    const rates = await loadUsdCrossRates();
    const cashUsd = sumWalletsInReportingUsd(wallets, rates);

    const positions = await tx.paperPosition.findMany({
      where: { userId: input.userId, accountType: input.accountType },
    });
    const gross = positions.reduce(
      (s, p) =>
        s +
        positionNotionalReportingUsd(
          p.assetType,
          Number(p.qty),
          Number(p.avgCost),
          rates,
        ),
      0,
    );
    const { buyingPower } = accountMetrics({
      accountType: input.accountType,
      cash: cashUsd,
      gross,
      borrowed: Number(fresh.borrowedBalance),
      interest: interest.interestAccrued,
    });

    const fromBal = await getWalletBalance(account.id, input.from, tx);
    const usdBal =
      input.from === "USD"
        ? fromBal
        : (wallets.find((w) => w.currency === "USD")?.balance ?? 0);
    const borrowedUsdDelta = computeFxBorrowDelta({
      accountType: input.accountType,
      from: input.from,
      usdWallet: usdBal,
      fromAmount: amounts.fromAmount,
      buyingPowerUsd: buyingPower,
    });

    if (input.from !== "USD" && fromBal + 1e-8 < amounts.fromAmount) {
      throw new TradingError("Insufficient wallet balance", "INSUFFICIENT_CURRENCY");
    }

    let borrowed = Number(fresh.borrowedBalance);
    if (borrowedUsdDelta > 0) {
      borrowed += borrowedUsdDelta;
      await adjustWalletInTx(tx, account.id, "USD", borrowedUsdDelta);
    }

    await adjustWalletInTx(tx, account.id, input.from, -amounts.fromAmount);
    await adjustWalletInTx(tx, account.id, input.to, amounts.toAmount);

    const usdAfter = await getWalletBalance(account.id, "USD", tx);
    await tx.paperAccount.update({
      where: { id: account.id },
      data: {
        borrowedBalance: borrowed,
        cashBalance: usdAfter,
        interestAccrued: interest.interestAccrued,
        interestAccruedAt: interest.interestAccruedAt,
      },
    });

    // Spec: FX into USD must NOT auto-repay borrowedBalance.
    await tx.paperFxConversion.create({
      data: {
        accountId: account.id,
        userId: input.userId,
        accountType: input.accountType,
        fromCurrency: input.from,
        toCurrency: input.to,
        fromAmount: amounts.fromAmount,
        toAmount: amounts.toAmount,
        rate: quote.rate,
        rateAsOf: new Date(`${quote.asOfDate}T00:00:00.000Z`),
        borrowedUsdDelta,
      },
    });

    return {
      fromAmount: amounts.fromAmount,
      toAmount: amounts.toAmount,
      rate: quote.rate,
      rateAsOf: quote.asOfDate,
      borrowedUsdDelta,
    };
  });
}
