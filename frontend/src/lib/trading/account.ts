import type { AccountType } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { PaperCurrency } from "@/lib/trading/currencies";
import {
  ensureWalletsForAccount,
  listWalletBalances,
  resetWalletsInTx,
} from "@/lib/trading/wallets";
import {
  loadUsdCrossRates,
  positionNotionalReportingUsd,
  sumWalletsInReportingUsd,
} from "@/lib/trading/reporting-equity";
import { accountMetrics } from "@/lib/trading/margin";

export const INITIAL_CASH = 100_000;
/** Margin accounts can hold up to 2× their equity in gross exposure. */
export const MARGIN_LEVERAGE = 2;
/** Annual interest rate charged on outstanding margin borrowing. */
export const MARGIN_INTEREST_APR = 0.08;

export const ACCOUNT_TYPES: AccountType[] = ["cash", "margin"];

type Decimalish = { toString(): string } | number;
const num = (v: Decimalish) => Number(v);

export async function ensureAccount(
  userId: string,
  accountType: AccountType = "cash",
) {
  const account = await prisma.paperAccount.upsert({
    where: { userId_accountType: { userId, accountType } },
    create: {
      userId,
      accountType,
      cashBalance: INITIAL_CASH,
      currency: "USD",
      reportingCurrency: "USD",
      ...(accountType === "margin"
        ? { interestAccruedAt: new Date() }
        : {}),
    },
    update: {},
  });
  await ensureWalletsForAccount(account.id, 0);
  // New accounts: wallets start at 0; sync USD from legacy cashBalance once.
  const usd = await prisma.paperCashWallet.findUnique({
    where: {
      accountId_currency: { accountId: account.id, currency: "USD" },
    },
  });
  if (usd && Number(usd.balance) === 0 && Number(account.cashBalance) > 0) {
    await prisma.paperCashWallet.update({
      where: { id: usd.id },
      data: { balance: account.cashBalance },
    });
  }
  return account;
}

/** Ensure both cash and margin books exist for a user. */
export async function ensureAccounts(userId: string) {
  const [cash, margin] = await Promise.all([
    ensureAccount(userId, "cash"),
    ensureAccount(userId, "margin"),
  ]);
  return { cash, margin };
}

export async function resetAccount(
  userId: string,
  accountType: AccountType = "cash",
) {
  const account = await ensureAccount(userId, accountType);
  await prisma.$transaction(async (tx) => {
    await tx.paperOrder.deleteMany({ where: { userId, accountType } });
    await tx.paperPosition.deleteMany({ where: { userId, accountType } });
    await tx.paperFxConversion.deleteMany({
      where: { userId, accountType },
    });
    await resetWalletsInTx(tx, account.id, INITIAL_CASH);
    await tx.paperAccount.update({
      where: { userId_accountType: { userId, accountType } },
      data: {
        cashBalance: INITIAL_CASH,
        borrowedBalance: 0,
        interestAccrued: 0,
        interestAccruedAt: accountType === "margin" ? new Date() : null,
        dayStartEquity: null,
        dayStartDate: null,
      },
    });
  });
  return ensureAccount(userId, accountType);
}

/** Accrue daily interest on outstanding margin debt. No-op for cash accounts
 * or when no borrowing exists. Call inside the caller's transaction/flow. */
export async function accrueInterest(
  accountType: AccountType,
  borrowed: number,
  interestAccrued: number,
  interestAccruedAt: Date | null,
): Promise<{ interestAccrued: number; interestAccruedAt: Date | null }> {
  if (accountType !== "margin" || borrowed <= 0) {
    return { interestAccrued, interestAccruedAt };
  }
  const now = new Date();
  const base = interestAccruedAt ?? now;
  const days = Math.max(0, (now.getTime() - base.getTime()) / 86_400_000);
  if (days <= 0) return { interestAccrued, interestAccruedAt };
  return {
    interestAccrued:
      interestAccrued + borrowed * MARGIN_INTEREST_APR * (days / 365),
    interestAccruedAt: now,
  };
}

/** Refresh interest on a margin account and persist it. Best-effort: a failed
 * accrual must never block an account read. */
export async function refreshAccountInterest(
  account: Awaited<ReturnType<typeof ensureAccount>>,
) {
  const borrowed = num(account.borrowedBalance);
  const accrued = await accrueInterest(
    account.accountType,
    borrowed,
    num(account.interestAccrued),
    account.interestAccruedAt,
  );
  if (
    accrued.interestAccrued === num(account.interestAccrued) &&
    accrued.interestAccruedAt === account.interestAccruedAt
  ) {
    return account;
  }
  return prisma.paperAccount.update({
    where: { id: account.id },
    data: {
      interestAccrued: accrued.interestAccrued,
      interestAccruedAt: accrued.interestAccruedAt,
    },
  });
}

export async function accountReportingMetrics(
  userId: string,
  accountType: AccountType,
) {
  const account = await ensureAccount(userId, accountType);
  await ensureWalletsForAccount(account.id);
  const wallets = await listWalletBalances(account.id);
  const rates = await loadUsdCrossRates();
  const cashUsd = sumWalletsInReportingUsd(wallets, rates);
  const positions = await prisma.paperPosition.findMany({
    where: { userId, accountType },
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
  const interest = await accrueInterest(
    account.accountType,
    num(account.borrowedBalance),
    num(account.interestAccrued),
    account.interestAccruedAt,
  );
  const metrics = accountMetrics({
    accountType,
    cash: cashUsd,
    gross,
    borrowed: num(account.borrowedBalance),
    interest: interest.interestAccrued,
  });
  return { account, wallets, rates, cashUsd, gross, interest, ...metrics };
}

export async function serializeAccountFull(
  account: Awaited<ReturnType<typeof ensureAccount>>,
) {
  await ensureWalletsForAccount(account.id);
  const wallets = await listWalletBalances(account.id);
  const usd =
    wallets.find((w) => w.currency === "USD")?.balance ??
    num(account.cashBalance);
  return {
    id: account.id,
    userId: account.userId,
    accountType: account.accountType,
    cashBalance: usd,
    currency: account.currency,
    reportingCurrency:
      "reportingCurrency" in account &&
      typeof (account as { reportingCurrency?: string }).reportingCurrency ===
        "string"
        ? (account as { reportingCurrency: string }).reportingCurrency
        : "USD",
    wallets: wallets as Array<{ currency: PaperCurrency; balance: number }>,
    borrowedBalance: num(account.borrowedBalance ?? 0),
    interestAccrued: num(account.interestAccrued ?? 0),
    interestAccruedAt: account.interestAccruedAt?.toISOString() ?? null,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

export function serializeAccount(account: {
  id: string;
  userId: string;
  accountType: AccountType;
  cashBalance: Decimalish;
  currency: string;
  borrowedBalance?: Decimalish;
  interestAccrued?: Decimalish;
  interestAccruedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  reportingCurrency?: string;
}) {
  return {
    id: account.id,
    userId: account.userId,
    accountType: account.accountType,
    cashBalance: num(account.cashBalance),
    currency: account.currency,
    reportingCurrency: account.reportingCurrency ?? "USD",
    borrowedBalance: num(account.borrowedBalance ?? 0),
    interestAccrued: num(account.interestAccrued ?? 0),
    interestAccruedAt: account.interestAccruedAt?.toISOString() ?? null,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}
