import type { AccountType, AssetType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { accrueInterest } from "@/lib/trading/account";
import { quoteCurrencyFor } from "@/lib/trading/currencies";
import { TradingError } from "@/lib/trading/errors";
import {
  planBuyWalletDelta,
  planSellWalletDelta,
} from "@/lib/trading/execute-wallet-plan";
import { recordTradeNotify } from "@/lib/trading/trade-notify";
import {
  adjustWalletInTx,
  ensureWalletsForAccount,
  getWalletBalance,
} from "@/lib/trading/wallets";

export { TradingError };

type Tx = Prisma.TransactionClient;

/** Apply a fill inside an existing transaction. Order must already be pending (or newly created). */
export async function applyFillInTx(
  tx: Tx,
  params: {
    orderId: string;
    userId: string;
    accountType: AccountType;
    symbol: string;
    assetType: AssetType;
    side: "buy" | "sell";
    qty: number;
    fillPrice: number;
  },
) {
  const {
    orderId,
    userId,
    accountType,
    symbol,
    assetType,
    side,
    qty,
    fillPrice,
  } = params;
  if (!(qty > 0) || !(fillPrice > 0)) {
    throw new TradingError("Invalid qty or price", "INVALID_FILL");
  }

  const accountWhere = { userId_accountType: { userId, accountType } };
  const account = await tx.paperAccount.findUnique({ where: accountWhere });
  if (!account) {
    throw new TradingError("Account not found", "NO_ACCOUNT");
  }

  await ensureWalletsForAccount(account.id, 0, tx);

  const interest = await accrueInterest(
    account.accountType,
    Number(account.borrowedBalance),
    Number(account.interestAccrued),
    account.interestAccruedAt,
  );

  const quoteCurrency = quoteCurrencyFor(assetType);
  const quoteWallet = await getWalletBalance(account.id, quoteCurrency, tx);
  const usdWallet = await getWalletBalance(account.id, "USD", tx);
  const borrowed = Number(account.borrowedBalance);
  const notional = qty * fillPrice;

  const posWhere = {
    userId_accountType_symbol_assetType: {
      userId,
      accountType,
      symbol,
      assetType,
    },
  };

  if (side === "buy") {
    const plan = planBuyWalletDelta({
      accountType,
      quoteCurrency,
      quoteWallet,
      usdWallet,
      notional,
      borrowed,
    });
    await adjustWalletInTx(tx, account.id, quoteCurrency, plan.walletDelta);
    const usdAfter = await getWalletBalance(account.id, "USD", tx);
    await tx.paperAccount.update({
      where: accountWhere,
      data: {
        cashBalance: usdAfter,
        borrowedBalance: plan.borrowedAfter,
        interestAccrued: interest.interestAccrued,
        interestAccruedAt: interest.interestAccruedAt,
      },
    });

    const pos = await tx.paperPosition.findUnique({ where: posWhere });
    if (!pos) {
      await tx.paperPosition.create({
        data: {
          userId,
          accountType,
          symbol,
          assetType,
          qty,
          avgCost: fillPrice,
        },
      });
    } else {
      const prevQty = Number(pos.qty);
      const prevCost = Number(pos.avgCost);
      const newQty = prevQty + qty;
      const newAvg = (prevQty * prevCost + notional) / newQty;
      await tx.paperPosition.update({
        where: { id: pos.id },
        data: { qty: newQty, avgCost: newAvg },
      });
    }
  } else {
    const pos = await tx.paperPosition.findUnique({ where: posWhere });
    const held = pos ? Number(pos.qty) : 0;
    if (held + 1e-8 < qty) {
      throw new TradingError("Insufficient position", "INSUFFICIENT_POSITION");
    }
    const plan = planSellWalletDelta({
      quoteCurrency,
      notional,
      borrowed,
    });
    await adjustWalletInTx(tx, account.id, quoteCurrency, plan.walletDelta);
    const usdAfter = await getWalletBalance(account.id, "USD", tx);
    await tx.paperAccount.update({
      where: accountWhere,
      data: {
        borrowedBalance: plan.borrowedAfter,
        cashBalance: usdAfter,
        interestAccrued: interest.interestAccrued,
        interestAccruedAt: interest.interestAccruedAt,
      },
    });
    const remain = held - qty;
    if (remain <= 1e-10) {
      await tx.paperPosition.delete({ where: { id: pos!.id } });
    } else {
      await tx.paperPosition.update({
        where: { id: pos!.id },
        data: { qty: remain },
      });
    }
  }

  const filled = await tx.paperOrder.update({
    where: { id: orderId },
    data: {
      status: "filled",
      filledPrice: fillPrice,
      filledAt: new Date(),
    },
  });

  await recordTradeNotify(tx, {
    userId,
    orderId,
    kind: "filled",
    symbol,
    assetType,
    side,
    qty,
    price: fillPrice,
  });

  return filled;
}

export async function fillPendingOrder(orderId: string, fillPrice: number) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.paperOrder.findUnique({ where: { id: orderId } });
    if (!order || order.status !== "pending") {
      return null;
    }
    return applyFillInTx(tx, {
      orderId: order.id,
      userId: order.userId,
      accountType: order.accountType,
      symbol: order.symbol,
      assetType: order.assetType,
      side: order.side,
      qty: Number(order.qty),
      fillPrice,
    });
  });
}

export function shouldTriggerPending(params: {
  type: "limit" | "stop" | "market";
  side: "buy" | "sell";
  price: number;
  limitPrice: number | null;
  stopPrice: number | null;
}): boolean {
  const { type, side, price, limitPrice, stopPrice } = params;
  if (type === "limit") {
    if (limitPrice == null) return false;
    return side === "buy" ? price <= limitPrice : price >= limitPrice;
  }
  if (type === "stop") {
    if (stopPrice == null) return false;
    return side === "buy" ? price >= stopPrice : price <= stopPrice;
  }
  return false;
}
