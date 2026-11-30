import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { convertFx } from "@/lib/trading/fx-convert";
import { TradingError } from "@/lib/trading/errors";
import { assertTradePasswordFromRequest } from "@/lib/trading/trade-password";

const currencyEnum = z.enum(["USD", "HKD", "CNY", "USDT"]);

const schema = z.object({
  accountType: z.enum(["cash", "margin"]).default("cash"),
  from: currencyEnum,
  to: currencyEnum,
  fromAmount: z.number().positive(),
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
    const result = await convertFx({
      userId: session.user.id,
      accountType: parsed.data.accountType,
      from: parsed.data.from,
      to: parsed.data.to,
      fromAmount: parsed.data.fromAmount,
    });
    return NextResponse.json({ conversion: result });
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
