import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { TradingError } from "@/lib/trading/errors";
import { repayUsdDebt } from "@/lib/trading/repay";
import { assertTradePasswordFromRequest } from "@/lib/trading/trade-password";

const schema = z.object({
  amount: z.number().positive(),
  tradePin: z.string().regex(/^\d{6}$/).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    await assertTradePasswordFromRequest(
      req,
      session.user.id,
      parsed.data.tradePin,
    );
  } catch (err) {
    const code = (err as Error & { code?: string }).code;
    if (code === "INVALID_TRADE_PASSWORD") {
      return NextResponse.json(
        { error: "Invalid trade password", code },
        { status: 401 },
      );
    }
    throw err;
  }

  try {
    const result = await repayUsdDebt({
      userId: session.user.id,
      accountType: "margin",
      amount: parsed.data.amount,
    });
    return NextResponse.json({ repay: result });
  } catch (err) {
    if (err instanceof TradingError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 400 },
      );
    }
    throw err;
  }
}
