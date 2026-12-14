import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fromDbLocale } from "@/i18n/config";
import {
  appBaseUrl,
  ensureUserInviteCodes,
  getPrimaryInviteCode,
  inviteRegisterUrl,
} from "@/lib/user/invites";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      locale: true,
      aiUsageCount: true,
      aiUsageLimit: true,
    },
  });
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureUserInviteCodes(userId);

  const primary = await getPrimaryInviteCode(userId);
  const invitedCount = await prisma.user.count({
    where: { invitedByUserId: userId },
  });

  const locale = fromDbLocale(user.locale);
  const base = appBaseUrl();

  return NextResponse.json({
    aiQuota: {
      used: user.aiUsageCount,
      limit: user.aiUsageLimit,
      remaining: Math.max(0, user.aiUsageLimit - user.aiUsageCount),
    },
    invitedCount,
    /** Single multi-use code for sharing. */
    invite: primary
      ? {
          code: primary.code,
          inviteLink: inviteRegisterUrl({
            baseUrl: base,
            locale,
            code: primary.code,
          }),
        }
      : null,
    /**
     * Backward-compatible list shape for older clients: one active row.
     * @deprecated prefer `invite`
     */
    invites: primary
      ? [
          {
            code: primary.code,
            used: false,
            usedAt: null,
            inviteLink: inviteRegisterUrl({
              baseUrl: base,
              locale,
              code: primary.code,
            }),
          },
        ]
      : [],
  });
}
