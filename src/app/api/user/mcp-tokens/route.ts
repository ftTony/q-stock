import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { createMcpToken, listMcpTokens } from "@/lib/mcp/token";

const createBody = z.object({
  label: z.string().max(64).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tokens = await listMcpTokens(session.user.id);
  return NextResponse.json({ tokens });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = createBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    const created = await createMcpToken({
      userId: session.user.id,
      label: parsed.data.label,
    });
    return NextResponse.json({
      id: created.id,
      label: created.label,
      prefix: created.prefix,
      /** Plaintext shown once — client must copy now. */
      token: created.token,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
