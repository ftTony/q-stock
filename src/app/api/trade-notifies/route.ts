import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TRADE_NOTIFY_LIST_CAP } from "@/lib/trading/trade-notify";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [items, unreadCount] = await Promise.all([
    prisma.tradeNotify.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: TRADE_NOTIFY_LIST_CAP,
    }),
    prisma.tradeNotify.count({
      where: { userId, readAt: null },
    }),
  ]);

  return NextResponse.json({
    unreadCount,
    items: items.map((n) => ({
      id: n.id,
      orderId: n.orderId,
      kind: n.kind,
      symbol: n.symbol,
      assetType: n.assetType,
      side: n.side,
      qty: Number(n.qty),
      price: n.price != null ? Number(n.price) : null,
      rejectReason: n.rejectReason,
      createdAt: n.createdAt.toISOString(),
      readAt: n.readAt?.toISOString() ?? null,
    })),
  });
}
