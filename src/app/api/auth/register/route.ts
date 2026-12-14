import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/email";
import { toDbLocale } from "@/i18n/config";
import { grantInviteAiBonus } from "@/lib/ai/usage";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(72),
  name: z.string().min(1).max(64).optional(),
  locale: z.string().optional(),
  inviteCode: z.string().min(6).max(32).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 409 },
      );
    }

    const locale = parsed.data.locale || "en";
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const rawInvite = parsed.data.inviteCode?.trim();

    let inviteOwnerId: string | null = null;

    if (rawInvite) {
      const inviteRow = await prisma.inviteCode.findUnique({
        where: { code: rawInvite },
        select: { ownerId: true },
      });
      if (!inviteRow) {
        return NextResponse.json(
          { error: "Invalid invite code" },
          { status: 400 },
        );
      }
      inviteOwnerId = inviteRow.ownerId;
    }

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          name: parsed.data.name,
          locale: toDbLocale(locale),
          ...(inviteOwnerId ? { invitedByUserId: inviteOwnerId } : {}),
        },
        select: { id: true, email: true, name: true },
      });

      if (inviteOwnerId) {
        // Multi-use: do not burn the code; reward inviter with +AI only.
        await grantInviteAiBonus(inviteOwnerId, tx);
      }

      return created;
    });

    void sendWelcomeEmail({
      to: user.email,
      name: user.name,
      locale,
    }).catch((err) => {
      console.error("[register] welcome email failed:", err);
    });

    const { trackConversionEvent } = await import("@/lib/billing/events");
    void trackConversionEvent("register", { userId: user.id });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("register", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
