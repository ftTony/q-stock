import type { AssetType, OrderSide, Prisma, TradeNotifyKind } from "@prisma/client";
import { reportError } from "@/lib/observability/report-error";

export const TRADE_NOTIFY_LIST_CAP = 20;

export type TradeNotifyInput = {
  userId: string;
  orderId: string;
  kind: TradeNotifyKind;
  symbol: string;
  assetType: AssetType;
  side: OrderSide;
  qty: number;
  price?: number | null;
  rejectReason?: string | null;
};

type NotifyClient = {
  tradeNotify: {
    create: (args: {
      data: {
        userId: string;
        orderId: string;
        kind: TradeNotifyKind;
        symbol: string;
        assetType: AssetType;
        side: OrderSide;
        qty: number;
        price?: number | null;
        rejectReason?: string | null;
      };
    }) => Promise<unknown>;
  };
};

/** Build create payload (pure; for tests). */
export function tradeNotifyCreateData(input: TradeNotifyInput) {
  return {
    userId: input.userId,
    orderId: input.orderId,
    kind: input.kind,
    symbol: input.symbol,
    assetType: input.assetType,
    side: input.side,
    qty: input.qty,
    price: input.price ?? null,
    rejectReason: input.rejectReason ?? null,
  };
}

/**
 * Append a trade bell event. Never throws — trading must not fail on notify.
 * Accepts Prisma client or transaction client.
 */
export async function recordTradeNotify(
  client: NotifyClient | Prisma.TransactionClient,
  input: TradeNotifyInput,
): Promise<void> {
  try {
    await (client as NotifyClient).tradeNotify.create({
      data: tradeNotifyCreateData(input),
    });
  } catch (err) {
    reportError(err, {
      source: "recordTradeNotify",
      userId: input.userId,
      extra: { orderId: input.orderId, kind: input.kind },
    });
  }
}
