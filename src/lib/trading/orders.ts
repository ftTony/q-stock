import type {
  AccountType,
  AssetType,
  OrderSide,
  OrderType,
  PaperOrder,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { getQuote } from "@/lib/market";
import { isMarketIndexSymbol } from "@/lib/market/indices";
import { withUserMarket } from "@/lib/market/with-user-market";
import { normalizeSymbol } from "@/lib/types";
import { accrueInterest, ensureAccount } from "@/lib/trading/account";
import { assertPaperRisk } from "@/lib/trading/assert-paper-risk";
import { quoteCurrencyFor } from "@/lib/trading/currencies";
import { accountMetrics } from "@/lib/trading/margin";
import { TradingError, applyFillInTx, fillPendingOrder, shouldTriggerPending } from "@/lib/trading/execute";
import { recordTradeNotify } from "@/lib/trading/trade-notify";
import { getWalletBalance } from "@/lib/trading/wallets";

export type PlaceOrderInput = {
  userId: string;
  accountType: AccountType;
  symbol: string;
  assetType: AssetType;
  side: OrderSide;
  type: OrderType;
  qty: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
  emotionTags?: string[];
  invalidationNote?: string | null;
  strategyId?: string | null;
  riskSnapshot?: Record<string, unknown> | null;
  /** Idempotency key; same user + id returns the first order. */
  clientRequestId?: string | null;
};

export function serializeOrder(order: PaperOrder) {
  return {
    id: order.id,
    userId: order.userId,
    accountType: order.accountType,
    symbol: order.symbol,
    assetType: order.assetType,
    side: order.side,
    type: order.type,
    qty: Number(order.qty),
    limitPrice: order.limitPrice != null ? Number(order.limitPrice) : null,
    stopPrice: order.stopPrice != null ? Number(order.stopPrice) : null,
    status: order.status,
    filledPrice: order.filledPrice != null ? Number(order.filledPrice) : null,
    filledAt: order.filledAt ? order.filledAt.toISOString() : null,
    rejectReason: order.rejectReason,
    emotionTags: order.emotionTags ?? [],
    invalidationNote: order.invalidationNote ?? null,
    strategyId: order.strategyId ?? null,
    riskSnapshot: order.riskSnapshot ?? null,
    clientRequestId: order.clientRequestId ?? null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

/** Current buying power for an account inside a transaction (reporting USD). */
async function buyingPowerInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  accountType: AccountType,
) {
  const account = await tx.paperAccount.findUniqueOrThrow({
    where: { userId_accountType: { userId, accountType } },
  });
  const { listWalletBalances } = await import("@/lib/trading/wallets");
  const {
    loadUsdCrossRates,
    positionNotionalReportingUsd,
    sumWalletsInReportingUsd,
  } = await import("@/lib/trading/reporting-equity");
  const wallets = await listWalletBalances(account.id, tx);
  const rates = await loadUsdCrossRates();
  const cash = sumWalletsInReportingUsd(wallets, rates);
  const positions = await tx.paperPosition.findMany({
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
    Number(account.borrowedBalance),
    Number(account.interestAccrued),
    account.interestAccruedAt,
  );
  return accountMetrics({
    accountType,
    cash,
    gross,
    borrowed: Number(account.borrowedBalance),
    interest: interest.interestAccrued,
  });
}

/** Quote-currency wallet for non-USD; reporting buying power for USD. */
async function assertBuyAffordableInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  accountType: AccountType,
  assetType: AssetType,
  notional: number,
) {
  const account = await tx.paperAccount.findUniqueOrThrow({
    where: { userId_accountType: { userId, accountType } },
  });
  const quoteCcy = quoteCurrencyFor(assetType);
  if (quoteCcy !== "USD") {
    const bal = await getWalletBalance(account.id, quoteCcy, tx);
    if (bal + 1e-8 < notional) {
      throw new TradingError(
        "Insufficient quote-currency cash — convert FX first",
        "INSUFFICIENT_CURRENCY",
      );
    }
    return;
  }
  const { buyingPower } = await buyingPowerInTx(tx, userId, accountType);
  if (buyingPower + 1e-8 < notional) {
    throw new TradingError("Insufficient cash", "INSUFFICIENT_CASH");
  }
}

function orderMeta(input: PlaceOrderInput): {
  emotionTags: string[];
  invalidationNote: string | null;
  strategyId: string | null;
  riskSnapshot?: Prisma.InputJsonValue;
  clientRequestId?: string;
} {
  return {
    emotionTags: input.emotionTags ?? [],
    invalidationNote: input.invalidationNote ?? null,
    strategyId: input.strategyId ?? null,
    riskSnapshot:
      input.riskSnapshot != null
        ? (input.riskSnapshot as Prisma.InputJsonValue)
        : undefined,
    ...(input.clientRequestId
      ? { clientRequestId: input.clientRequestId }
      : {}),
  };
}

function isUniqueClientRequestConflict(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  );
}

async function findByClientRequestId(
  userId: string,
  clientRequestId: string | null | undefined,
  tx?: Prisma.TransactionClient,
) {
  if (!clientRequestId) return null;
  const db = tx ?? prisma;
  return db.paperOrder.findUnique({
    where: {
      userId_clientRequestId: { userId, clientRequestId },
    },
  });
}

export async function placeOrder(input: PlaceOrderInput) {
  return withUserMarket(input.userId, () => placeOrderInner(input));
}

async function placeOrderInner(input: PlaceOrderInput) {
  const existing = await findByClientRequestId(
    input.userId,
    input.clientRequestId,
  );
  if (existing) return existing;

  const symbol = normalizeSymbol(input.symbol, input.assetType);
  // Indices have quotes but no tradable instrument — reject at the domain
  // layer so direct API calls can't open paper orders on SPX/HSI/SSEC etc.
  if (isMarketIndexSymbol(symbol)) {
    throw new TradingError("Index symbols are not tradable", "INDEX_NOT_TRADABLE");
  }
  const qty = input.qty;

  if (!(qty > 0) || !Number.isFinite(qty)) {
    throw new TradingError("Invalid quantity", "INVALID_QTY");
  }
  if (input.type === "limit") {
    if (!(input.limitPrice && input.limitPrice > 0)) {
      throw new TradingError("limitPrice required", "INVALID_LIMIT");
    }
  }
  if (input.type === "stop") {
    if (!(input.stopPrice && input.stopPrice > 0)) {
      throw new TradingError("stopPrice required", "INVALID_STOP");
    }
  }

  await ensureAccount(input.userId, input.accountType);
  await assertPaperRisk({
    userId: input.userId,
    accountType: input.accountType,
    symbol,
    assetType: input.assetType,
    side: input.side,
    qty,
    type: input.type,
    limitPrice: input.limitPrice,
    stopPrice: input.stopPrice,
    emotionTags: input.emotionTags,
  });

  if (input.type === "market") {
    const quote = await getQuote(symbol, input.assetType);
    const fillPrice = quote.price;
    if (!(fillPrice > 0)) {
      throw new TradingError("Invalid market price", "NO_QUOTE");
    }

    try {
      return await prisma.$transaction(async (tx) => {
        if (input.side === "buy") {
          await assertBuyAffordableInTx(
            tx,
            input.userId,
            input.accountType,
            input.assetType,
            qty * fillPrice,
          );
        } else {
          const pos = await tx.paperPosition.findUnique({
            where: {
              userId_accountType_symbol_assetType: {
                userId: input.userId,
                accountType: input.accountType,
                symbol,
                assetType: input.assetType,
              },
            },
          });
          const held = pos ? Number(pos.qty) : 0;
          if (held + 1e-8 < qty) {
            throw new TradingError(
              "Insufficient position",
              "INSUFFICIENT_POSITION",
            );
          }
        }

        const order = await tx.paperOrder.create({
          data: {
            userId: input.userId,
            accountType: input.accountType,
            symbol,
            assetType: input.assetType,
            side: input.side,
            type: "market",
            qty,
            status: "pending",
            ...orderMeta(input),
          },
        });

        await recordTradeNotify(tx, {
          userId: input.userId,
          orderId: order.id,
          kind: "placed",
          symbol,
          assetType: input.assetType,
          side: input.side,
          qty,
          price: fillPrice,
        });

        return applyFillInTx(tx, {
          orderId: order.id,
          userId: input.userId,
          accountType: input.accountType,
          symbol,
          assetType: input.assetType,
          side: input.side,
          qty,
          fillPrice,
        });
      });
    } catch (err) {
      if (isUniqueClientRequestConflict(err)) {
        const hit = await findByClientRequestId(
          input.userId,
          input.clientRequestId,
        );
        if (hit) return hit;
      }
      throw err;
    }
  }

  // Limit / stop: validate then park as pending (fill immediately if already triggered)
  let order: PaperOrder;
  try {
    order = await prisma.$transaction(async (tx) => {
      if (input.side === "buy") {
        const reservePrice =
          input.type === "limit"
            ? Number(input.limitPrice)
            : Number(input.stopPrice);
        await assertBuyAffordableInTx(
          tx,
          input.userId,
          input.accountType,
          input.assetType,
          qty * reservePrice,
        );
      } else {
        const pos = await tx.paperPosition.findUnique({
          where: {
            userId_accountType_symbol_assetType: {
              userId: input.userId,
              accountType: input.accountType,
              symbol,
              assetType: input.assetType,
            },
          },
        });
        const held = pos ? Number(pos.qty) : 0;
        const pendingSells = await tx.paperOrder.findMany({
          where: {
            userId: input.userId,
            accountType: input.accountType,
            symbol,
            assetType: input.assetType,
            side: "sell",
            status: "pending",
          },
        });
        const reserved = pendingSells.reduce((s, o) => s + Number(o.qty), 0);
        if (held - reserved + 1e-8 < qty) {
          throw new TradingError(
            "Insufficient position",
            "INSUFFICIENT_POSITION",
          );
        }
      }

      return tx.paperOrder.create({
        data: {
          userId: input.userId,
          accountType: input.accountType,
          symbol,
          assetType: input.assetType,
          side: input.side,
          type: input.type,
          qty,
          limitPrice: input.type === "limit" ? input.limitPrice! : null,
          stopPrice: input.type === "stop" ? input.stopPrice! : null,
          status: "pending",
          ...orderMeta(input),
        },
      });
    });
  } catch (err) {
    if (isUniqueClientRequestConflict(err)) {
      const hit = await findByClientRequestId(
        input.userId,
        input.clientRequestId,
      );
      if (hit) return hit;
    }
    throw err;
  }

  await recordTradeNotify(prisma, {
    userId: input.userId,
    orderId: order.id,
    kind: "placed",
    symbol,
    assetType: input.assetType,
    side: input.side,
    qty,
    price:
      input.type === "limit"
        ? (input.limitPrice ?? null)
        : (input.stopPrice ?? null),
  });

  try {
    const quote = await getQuote(symbol, input.assetType);
    const price = quote.price;
    if (
      price > 0 &&
      shouldTriggerPending({
        type: input.type,
        side: input.side,
        price,
        limitPrice: input.limitPrice ?? null,
        stopPrice: input.stopPrice ?? null,
      })
    ) {
      const filled = await fillPendingOrder(order.id, price);
      if (filled) return filled;
    }
  } catch (err) {
    if (err instanceof TradingError) {
      await prisma.paperOrder.update({
        where: { id: order.id },
        data: { status: "rejected", rejectReason: err.message },
      });
      await recordTradeNotify(prisma, {
        userId: input.userId,
        orderId: order.id,
        kind: "rejected",
        symbol,
        assetType: input.assetType,
        side: input.side,
        qty,
        rejectReason: err.message,
      });
      throw err;
    }
    // quote failure: leave pending for worker
    const { reportError } = await import("@/lib/observability/report-error");
    reportError(err, {
      source: "placeOrder.fillPending",
      extra: { orderId: order.id, symbol, assetType: input.assetType },
    });
  }

  return order;
}

export async function cancelOrder(userId: string, orderId: string) {
  const order = await prisma.paperOrder.findFirst({
    where: { id: orderId, userId },
  });
  if (!order) {
    throw new TradingError("Order not found", "NOT_FOUND");
  }
  if (order.status !== "pending") {
    throw new TradingError("Only pending orders can be cancelled", "NOT_PENDING");
  }
  return prisma.paperOrder.update({
    where: { id: orderId },
    data: { status: "cancelled" },
  });
}

export type ModifyOrderInput = {
  userId: string;
  orderId: string;
  qty: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
};

/** Amend pending paper order qty / trigger price (type & side unchanged). */
export async function modifyOrder(input: ModifyOrderInput) {
  const order = await prisma.paperOrder.findFirst({
    where: { id: input.orderId, userId: input.userId },
  });
  if (!order) {
    throw new TradingError("Order not found", "NOT_FOUND");
  }
  if (order.status !== "pending") {
    throw new TradingError("Only pending orders can be modified", "NOT_PENDING");
  }

  const qty = input.qty;
  if (!(qty > 0) || !Number.isFinite(qty)) {
    throw new TradingError("Invalid quantity", "INVALID_QTY");
  }

  let limitPrice = order.limitPrice != null ? Number(order.limitPrice) : null;
  let stopPrice = order.stopPrice != null ? Number(order.stopPrice) : null;

  if (order.type === "limit") {
    const next = input.limitPrice;
    if (!(next != null && next > 0)) {
      throw new TradingError("limitPrice required", "INVALID_LIMIT");
    }
    limitPrice = next;
  }
  if (order.type === "stop") {
    const next = input.stopPrice;
    if (!(next != null && next > 0)) {
      throw new TradingError("stopPrice required", "INVALID_STOP");
    }
    stopPrice = next;
  }

  await assertPaperRisk({
    userId: input.userId,
    accountType: order.accountType,
    symbol: order.symbol,
    assetType: order.assetType,
    side: order.side,
    qty,
    type: order.type,
    limitPrice,
    stopPrice,
  });

  const updated = await prisma.$transaction(async (tx) => {
    if (order.side === "buy") {
      const reserve =
        order.type === "limit"
          ? Number(limitPrice)
          : order.type === "stop"
            ? Number(stopPrice)
            : 0;
      if (reserve > 0) {
        await assertBuyAffordableInTx(
          tx,
          input.userId,
          order.accountType,
          order.assetType,
          qty * reserve,
        );
      }
    } else {
      const pos = await tx.paperPosition.findUnique({
        where: {
          userId_accountType_symbol_assetType: {
            userId: input.userId,
            accountType: order.accountType,
            symbol: order.symbol,
            assetType: order.assetType,
          },
        },
      });
      const held = pos ? Number(pos.qty) : 0;
      const pendingSells = await tx.paperOrder.findMany({
        where: {
          userId: input.userId,
          accountType: order.accountType,
          symbol: order.symbol,
          assetType: order.assetType,
          side: "sell",
          status: "pending",
          NOT: { id: order.id },
        },
      });
      const reserved = pendingSells.reduce((s, o) => s + Number(o.qty), 0);
      if (held - reserved + 1e-8 < qty) {
        throw new TradingError("Insufficient position", "INSUFFICIENT_POSITION");
      }
    }

    return tx.paperOrder.update({
      where: { id: order.id },
      data: {
        qty,
        limitPrice: order.type === "limit" ? limitPrice : null,
        stopPrice: order.type === "stop" ? stopPrice : null,
      },
    });
  });

  try {
    const quote = await getQuote(order.symbol, order.assetType);
    const price = quote.price;
    if (
      price > 0 &&
      shouldTriggerPending({
        type: order.type,
        side: order.side,
        price,
        limitPrice,
        stopPrice,
      })
    ) {
      const filled = await fillPendingOrder(updated.id, price);
      if (filled) return filled;
    }
  } catch (err) {
    if (err instanceof TradingError) throw err;
  }

  return updated;
}
