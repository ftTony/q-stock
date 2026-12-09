import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  MAX_USER_CHART_INDICATORS,
  MAX_USER_CHART_INDICATOR_SOURCE,
} from "@/lib/chart/user-chart-indicator-limits";

const upsertSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(64),
  shortLabel: z.string().trim().min(1).max(24),
  lang: z.enum(["ts", "py"]),
  pane: z.enum(["candle", "separate"]),
  source: z.string().min(1).max(MAX_USER_CHART_INDICATOR_SOURCE),
  updatedAt: z.string().datetime().optional(),
});

function serialize(row: {
  id: string;
  name: string;
  shortLabel: string;
  lang: string;
  pane: string;
  source: string;
  updatedAt: Date;
  createdAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    shortLabel: row.shortLabel,
    lang: row.lang === "py" ? "py" : "ts",
    pane: row.pane === "candle" ? "candle" : "separate",
    source: row.source,
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rows = await prisma.userChartIndicator.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    take: MAX_USER_CHART_INDICATORS,
  });
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = upsertSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const userId = session.user.id;
  const data = parsed.data;

  if (data.id) {
    const existing = await prisma.userChartIndicator.findFirst({
      where: { id: data.id, userId },
    });
    if (existing) {
      const row = await prisma.userChartIndicator.update({
        where: { id: data.id },
        data: {
          name: data.name,
          shortLabel: data.shortLabel,
          lang: data.lang,
          pane: data.pane,
          source: data.source,
        },
      });
      return NextResponse.json({ item: serialize(row) });
    }
    const count = await prisma.userChartIndicator.count({ where: { userId } });
    if (count >= MAX_USER_CHART_INDICATORS) {
      return NextResponse.json(
        { error: "Limit reached", max: MAX_USER_CHART_INDICATORS },
        { status: 400 },
      );
    }
    const row = await prisma.userChartIndicator.create({
      data: {
        id: data.id,
        userId,
        name: data.name,
        shortLabel: data.shortLabel,
        lang: data.lang,
        pane: data.pane,
        source: data.source,
      },
    });
    return NextResponse.json({ item: serialize(row) }, { status: 201 });
  }

  const count = await prisma.userChartIndicator.count({ where: { userId } });
  if (count >= MAX_USER_CHART_INDICATORS) {
    return NextResponse.json(
      { error: "Limit reached", max: MAX_USER_CHART_INDICATORS },
      { status: 400 },
    );
  }

  const row = await prisma.userChartIndicator.create({
    data: {
      userId,
      name: data.name,
      shortLabel: data.shortLabel,
      lang: data.lang,
      pane: data.pane,
      source: data.source,
    },
  });
  return NextResponse.json({ item: serialize(row) }, { status: 201 });
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  const existing = await prisma.userChartIndicator.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.userChartIndicator.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
