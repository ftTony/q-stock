/**
 * Hosted MCP Streamable HTTP (sidecar — not Next.js).
 * Usage: MCP_HTTP_PORT=3002 npx tsx src/mcp/http-server.ts
 */
import http from "node:http";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { runWithMcpUserIdAsync } from "@/mcp/auth";
import { createQStockMcpServer } from "@/mcp/create-server";
import {
  parseBearerAuthorization,
  verifyMcpBearerToken,
} from "@/lib/mcp/token";

const PORT = Number(process.env.MCP_HTTP_PORT || 3002);
const HOST = process.env.MCP_HTTP_HOST || "0.0.0.0";

const CORS_HEADERS: Record<string, string> = {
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
  if (req.method === "OPTIONS") {
    return withCors(new Response(null, { status: 204 }));
  }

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

function readBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function toWebRequest(req: http.IncomingMessage, body: Buffer): Request {
  const host = req.headers.host || `127.0.0.1:${PORT}`;
  const url = `http://${host}${req.url || "/"}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else {
      headers.set(k, v);
    }
  }
  const method = (req.method || "GET").toUpperCase();
  const init: RequestInit = { method, headers };
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    init.body = new Uint8Array(body);
  }
  return new Request(url, init);
}

async function writeWebResponse(
  res: http.ServerResponse,
  webRes: Response,
): Promise<void> {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

const server = http.createServer(async (req, res) => {
  try {
    const pathOnly = (req.url || "/").split("?")[0];
    if (req.method === "GET" && (pathOnly === "/health" || pathOnly === "/")) {
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, service: "q-stock-mcp" }));
      return;
    }

    const body = await readBody(req);
    const webReq = toWebRequest(req, body);
    const webRes = await handleMcp(webReq);
    await writeWebResponse(res, webRes);
  } catch (err) {
    console.error("[q-stock-mcp-http]", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Internal Server Error" }));
  }
});

server.listen(PORT, HOST, () => {
  console.error(
    `[q-stock-mcp-http] listening http://${HOST}:${PORT} (Bearer qsk_mcp_* required; GET /health open)`,
  );
});
