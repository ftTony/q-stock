import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  MAX_INDICATOR_FAVORITES,
  normalizeChartPrefs,
  type UserChartPrefs,
} from "@/lib/chart/user-chart-prefs";

const putSchema = z.object({
  indicatorFavorites: z
    .array(z.string().min(1).max(64))
    .max(MAX_INDICATOR_FAVORITES),
  updatedAt: z.string().datetime(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { chartPrefs: true },
  });
  const prefs = normalizeChartPrefs(user?.chartPrefs);
  return NextResponse.json({ prefs });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = putSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const incoming: UserChartPrefs = {
    indicatorFavorites: parsed.data.indicatorFavorites.slice(
      0,
      MAX_INDICATOR_FAVORITES,
    ),
    updatedAt: parsed.data.updatedAt,
  };

  const userId = session.user.id;
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { chartPrefs: true },
  });
  const current = normalizeChartPrefs(existing?.chartPrefs);
  const incomingT = Date.parse(incoming.updatedAt) || 0;
  const currentT = Date.parse(current.updatedAt) || 0;

  // Server LWW: keep newer blob.
  const next = incomingT >= currentT ? incoming : current;

  await prisma.user.update({
    where: { id: userId },
    data: { chartPrefs: next },
  });

  return NextResponse.json({ prefs: next });
}
