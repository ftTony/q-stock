import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { runWithMcpUserIdAsync } from "@/mcp/auth";
import { createQStockMcpServer } from "@/mcp/create-server";
import {
  parseBearerAuthorization,
  verifyMcpBearerToken,
} from "@/lib/mcp/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS: HeadersInit = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, mcp-session-id, Last-Event-ID, mcp-protocol-version",
  "Access-Control-Expose-Headers": "mcp-session-id, mcp-protocol-version",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function unauthorized(): Response {
  return withCors(
    new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "WWW-Authenticate": "Bearer",
      },
    }),
  );
}

async function handleMcp(req: Request): Promise<Response> {
  const bearer = parseBearerAuthorization(req.headers.get("authorization"));
  if (!bearer) return unauthorized();

  const verified = await verifyMcpBearerToken(bearer);
  if (!verified) return unauthorized();

  return runWithMcpUserIdAsync(
    verified.userId,
    async () => {
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      const server = createQStockMcpServer();
      await server.connect(transport);
      const res = await transport.handleRequest(req);
      return withCors(res);
    },
    bearer,
  );
}

export async function OPTIONS() {
  return withCors(new Response(null, { status: 204 }));
}

export async function GET(req: Request) {
  return handleMcp(req);
}

export async function POST(req: Request) {
  return handleMcp(req);
}

export async function DELETE(req: Request) {
  return handleMcp(req);
}
