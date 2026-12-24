import type { Prisma } from "@prisma/client";
import { PAPER_CURRENCIES, type PaperCurrency } from "@/lib/trading/currencies";
import { TradingError } from "@/lib/trading/errors";
import { prisma } from "@/lib/db";

type Tx = Prisma.TransactionClient;

export function assertNonNegativeBalance(current: number, delta: number): void {
  if (current + delta < -1e-8) {
    throw new TradingError("Insufficient wallet balance", "INSUFFICIENT_CURRENCY");
  }
}

export function seedWalletBalances(initialUsd: number): Array<{
  currency: PaperCurrency;
  balance: number;
}> {
  return PAPER_CURRENCIES.map((currency) => ({
    currency,
    balance: currency === "USD" ? initialUsd : 0,
  }));
}

export async function ensureWalletsForAccount(
  accountId: string,
  initialUsd = 0,
  client: typeof prisma | Tx = prisma,
): Promise<void> {
  const seeds = seedWalletBalances(initialUsd);
  await Promise.all(
    seeds.map((row) =>
      client.paperCashWallet.upsert({
        where: {
          accountId_currency: { accountId, currency: row.currency },
        },
        create: {
          accountId,
          currency: row.currency,
          balance: row.balance,
        },
        update: {},
      }),
    ),
  );
}

export async function getWalletBalance(
  accountId: string,
  currency: PaperCurrency,
  client: typeof prisma | Tx = prisma,
): Promise<number> {
  const row = await client.paperCashWallet.findUnique({
    where: { accountId_currency: { accountId, currency } },
  });
  return row ? Number(row.balance) : 0;
}

export async function listWalletBalances(
  accountId: string,
  client: typeof prisma | Tx = prisma,
): Promise<Array<{ currency: PaperCurrency; balance: number }>> {
  const rows = await client.paperCashWallet.findMany({ where: { accountId } });
  const byCur = new Map(rows.map((r) => [r.currency, Number(r.balance)]));
  return PAPER_CURRENCIES.map((currency) => ({
    currency,
    balance: byCur.get(currency) ?? 0,
  }));
}

/** Apply delta to a wallet balance; rejects if result would be negative. */
export async function adjustWalletInTx(
  tx: Tx,
  accountId: string,
  currency: PaperCurrency,
  delta: number,
): Promise<number> {
  const row = await tx.paperCashWallet.findUnique({
    where: { accountId_currency: { accountId, currency } },
  });
  const current = row ? Number(row.balance) : 0;
  assertNonNegativeBalance(current, delta);
  const next = current + delta;
  if (!row) {
    await tx.paperCashWallet.create({
      data: { accountId, currency, balance: next },
    });
  } else {
    await tx.paperCashWallet.update({
      where: { id: row.id },
      data: { balance: next },
    });
  }
  return next;
}

export async function resetWalletsInTx(
  tx: Tx,
  accountId: string,
  initialUsd: number,
): Promise<void> {
  const seeds = seedWalletBalances(initialUsd);
  for (const row of seeds) {
    await tx.paperCashWallet.upsert({
      where: {
        accountId_currency: { accountId, currency: row.currency },
      },
      create: {
        accountId,
        currency: row.currency,
        balance: row.balance,
      },
      update: { balance: row.balance },
    });
  }
}
