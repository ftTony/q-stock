import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const bodySchema = z
  .object({
    ids: z.array(z.string().min(1)).max(50).optional(),
    all: z.boolean().optional(),
  })
  .refine((v) => v.all === true || (v.ids != null && v.ids.length > 0), {
    message: "Provide all:true or non-empty ids",
  });

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const userId = session.user.id;
  const now = new Date();

  if (parsed.data.all) {
    const result = await prisma.tradeNotify.updateMany({
      where: { userId, readAt: null },
      data: { readAt: now },
    });
    return NextResponse.json({ updated: result.count });
  }

  const result = await prisma.tradeNotify.updateMany({
    where: {
      userId,
      id: { in: parsed.data.ids! },
      readAt: null,
    },
    data: { readAt: now },
  });
  return NextResponse.json({ updated: result.count });
}
