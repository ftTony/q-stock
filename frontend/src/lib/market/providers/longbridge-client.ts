import { withTimeout } from "@/lib/async/with-timeout";
import { prisma } from "@/lib/db";
import { encryptJson } from "@/lib/crypto/secret-box";
import {
  getMarketCreds,
  invalidateUserMarketCredsCache,
} from "@/lib/market/creds-context";
import {
  envLongbridgeCreds,
  resolveLongbridgeCreds,
} from "@/lib/market/resolve-market-creds";
import {
  fingerprintLongbridge,
  isLongbridgeBearer,
  type LongbridgeBearerCreds,
  type LongbridgeCreds,
} from "@/lib/market/creds-types";
import {
  isLongbridgeCircuitOpen,
  shouldTripLongbridgeCircuit,
  tripLongbridgeCircuit,
} from "@/lib/market/providers/longbridge-circuit";
import {
  expiresAtFromExpiresIn,
  getLongbridgeHttpUrl,
  getLongbridgeOAuthClientId,
  getLongbridgeQuoteWsUrl,
  refreshAccessToken,
  shouldRefreshAccessToken,
  writeLongbridgeSdkTokenFile,
} from "@/lib/market/providers/longbridge-oauth";
import { toLongbridgeSymbol, normalizeSymbol } from "@/lib/market/symbols";
import { MarketDataError } from "@/lib/market/types";
import type { AssetType, OhlcvBar, PriceAdjust } from "@/lib/types";

/** Cap hung `QuoteContext.new` / socket token Connect so the create gate releases. */
const LB_CTX_CREATE_MS = 4_000;

function noteLongbridgeFailure(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  if (shouldTripLongbridgeCircuit(msg)) tripLongbridgeCircuit();
}

function assertLongbridgeCircuitClosed(): void {
  if (isLongbridgeCircuitOpen()) {
    throw new MarketDataError(
      "Longbridge circuit open (recent Connect/timeout)",
      "longbridge",
    );
  }
}

export type LbModule = typeof import("longbridge");

/** Longbridge Language enum: 0=zh-CN, 1=zh-HK, 2=en. */
export type LbLanguageId = 0 | 1 | 2 | "default";

type QuoteCtx = InstanceType<LbModule["QuoteContext"]>;
type ContentCtx = InstanceType<LbModule["ContentContext"]>;
type FundamentalCtx = InstanceType<LbModule["FundamentalContext"]>;
type MarketCtx = InstanceType<LbModule["MarketContext"]>;

/**
 * Persist context maps on globalThis so Next.js HMR does not orphan
 * WebSocket connections (account limit is typically 10).
 */
type LbGlobal = {
  lbPromise: Promise<LbModule> | null;
  quote: Map<string, QuoteCtx>;
  content: Map<string, ContentCtx>;
  fundamental: Map<string, FundamentalCtx>;
  market: Map<string, MarketCtx>;
};

const G = (() => {
  const g = globalThis as typeof globalThis & { __qstockLb?: Partial<LbGlobal> & {
    quote: Map<string, QuoteCtx>;
    content: Map<string, ContentCtx>;
    fundamental: Map<string, FundamentalCtx>;
  } };
  if (!g.__qstockLb) {
    g.__qstockLb = {
      lbPromise: null,
      quote: new Map(),
      content: new Map(),
      fundamental: new Map(),
      market: new Map(),
    };
  } else if (!g.__qstockLb.market) {
    // Hot-upgrade older global shape without dropping live quote sockets.
    g.__qstockLb.market = new Map();
  }
  return g.__qstockLb as LbGlobal;
})();

/** Content/fundamental only — quote/market are process singletons (callback port). */
const MAX_FP = 2;

/**
 * Native SDK binds one local callback server (e.g. :60355) per process.
 * Creating QuoteContext per BYOK user races that port → EADDRINUSE in prod.
 * Prefer platform env for the singleton; fall back to the requesting creds.
 */
function quoteSingletonCreds(): LongbridgeCreds {
  return envLongbridgeCreds() ?? requireLongbridgeCreds();
}

/** Serialize ALL Context.new() calls process-wide (quote/market/content/…). */
let ctxCreateGate: Promise<unknown> = Promise.resolve();

function withGlobalCtxCreate<T>(fn: () => Promise<T>): Promise<T> {
  const run = ctxCreateGate.then(fn, fn);
  ctxCreateGate = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function requireLongbridgeCreds(): LongbridgeCreds {
  const c = resolveLongbridgeCreds();
  if (!c) {
    throw new MarketDataError(
      "Longbridge credentials not configured for this user",
      "longbridge",
    );
  }
  return c;
}

/** True when platform env or request ALS has Longbridge credentials. */
export function hasLongbridgeCreds(): boolean {
  return Boolean(resolveLongbridgeCreds());
}

export async function loadLb(): Promise<LbModule> {
  if (!G.lbPromise) {
    G.lbPromise = import("longbridge");
  }
  return G.lbPromise;
}

/** Overnight / extended US quotes — off only when env is explicitly false. */
function longbridgeEnableOvernight(): boolean {
  const v = process.env.LONGBRIDGE_ENABLE_OVERNIGHT?.trim().toLowerCase();
  if (v === "0" || v === "false" || v === "no") return false;
  return true;
}

/** Serialize disk token write + OAuth.build (SDK path is per client_id). */
let oauthGate: Promise<unknown> = Promise.resolve();

function withOAuthGate<T>(fn: () => Promise<T>): Promise<T> {
  const run = oauthGate.then(fn, fn);
  oauthGate = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

const refreshInflight = new Map<string, Promise<LongbridgeBearerCreds>>();

async function persistUserBearer(
  userId: string,
  next: LongbridgeBearerCreds,
): Promise<void> {
  const payload = encryptJson(next);
  await prisma.userMarketCredential.upsert({
    where: { userId_provider: { userId, provider: "longbridge" } },
    create: { userId, provider: "longbridge", payload },
    update: { payload },
  });
  invalidateUserMarketCredsCache(userId);
  const store = getMarketCreds();
  if (store.userId === userId) {
    store.longbridge = next;
  }
}

/**
 * Renew OAuth access_token when near expiry. Env-only / no-refresh tokens
 * are returned unchanged.
 */
export async function ensureFreshLongbridgeBearer(
  creds: LongbridgeBearerCreds,
): Promise<LongbridgeBearerCreds> {
  if (!shouldRefreshAccessToken(creds.expiresAt) || !creds.refreshToken) {
    return creds;
  }
  const clientId = getLongbridgeOAuthClientId();
  const userId = getMarketCreds().userId;
  if (!clientId || !userId) return creds;

  const existing = refreshInflight.get(userId);
  if (existing) return existing;

  const job = (async () => {
    const tokens = await refreshAccessToken({
      refreshToken: creds.refreshToken!,
      clientId,
    });
    const next: LongbridgeBearerCreds = {
      mode: "bearer",
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken || creds.refreshToken,
      expiresAt: expiresAtFromExpiresIn(tokens.expiresIn),
    };
    await persistUserBearer(userId, next);
    return next;
  })().finally(() => {
    refreshInflight.delete(userId);
  });

  refreshInflight.set(userId, job);
  try {
    return await job;
  } catch (err) {
    console.warn(
      "[longbridge] token refresh failed:",
      err instanceof Error ? err.message : err,
    );
    return creds;
  }
}

function extraConfig(language?: LbLanguageId) {
  syncLongbridgeHostEnv();
  const extra: {
    httpUrl: string;
    quoteWsUrl: string;
    language?: number;
    enableOvernight?: boolean;
  } = {
    // Pin HTTP + quote WS to the same region (.com default; override via env).
    httpUrl: getLongbridgeHttpUrl(),
    quoteWsUrl: getLongbridgeQuoteWsUrl(),
    enableOvernight: longbridgeEnableOvernight(),
  };
  if (language !== undefined && language !== "default") {
    extra.language = language;
  }
  return extra;
}

/**
 * Build SDK Config for API Key or OAuth bearer.
 * Bearer path: refresh → write SDK token file → Config.fromOAuth.
 */
export async function makeLongbridgeConfig(
  lb: LbModule,
  creds: LongbridgeCreds,
  language?: LbLanguageId,
) {
  const extra = extraConfig(language);
  if (!isLongbridgeBearer(creds)) {
    return lb.Config.fromApikey(
      creds.appKey,
      creds.appSecret,
      creds.accessToken,
      extra,
    );
  }

  const clientId = getLongbridgeOAuthClientId();
  if (!clientId) {
    throw new MarketDataError(
      "Longbridge OAuth is not configured (LONGBRIDGE_OAUTH_CLIENT_ID)",
      "longbridge",
    );
  }

  const fresh = await ensureFreshLongbridgeBearer(creds);
  return withOAuthGate(async () => {
    await writeLongbridgeSdkTokenFile(clientId, fresh);
    const oauth = await new Promise<InstanceType<LbModule["OAuth"]>>(
      (resolve, reject) => {
        void lb.OAuth.build(clientId, (err, url) => {
          reject(
            new MarketDataError(
              err?.message ||
                `Longbridge OAuth requires re-authorization${url ? ` (${url})` : ""}`,
              "longbridge",
            ),
          );
        }).then(resolve, reject);
      },
    );
    return lb.Config.fromOAuth(oauth, extra);
  });
}

function trimFpMap<V>(map: Map<string, V>, max: number) {
  while (map.size > max) {
    const first = map.keys().next().value;
    if (first === undefined) break;
    // Node SDK has no close(); orphaned sockets expire server-side in ~1–5min.
    map.delete(first);
  }
}

function mapConnError(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err);
  if (/connections limitation/i.test(msg)) {
    throw new MarketDataError(
      "Longbridge quote connections exhausted (limit 10). Reuse one QuoteContext; wait 1–5 min after restarts, then retry.",
      "longbridge",
    );
  }
  if (/address already in use|failed to bind callback server/i.test(msg)) {
    throw new MarketDataError(
      "Longbridge local callback port busy (reuse Market/Quote context; restart web once if stuck).",
      "longbridge",
    );
  }
  throw err instanceof Error ? err : new Error(msg);
}

/** Cred fingerprint + HTTP region so flipping .com↔.cn does not reuse sockets. */
function ctxCacheKey(creds: LongbridgeCreds): string {
  return `${fingerprintLongbridge(creds)}@${getLongbridgeHttpUrl()}`;
}

/**
 * Drop singleton maps when HTTP region / cred fingerprint changed.
 * Env hot-reload keeps the process alive; reusing a .cn socket after pinning
 * `.com` would keep failing Connect until a full restart.
 */
function dropStaleLbMaps(key: string) {
  for (const map of [G.quote, G.content, G.fundamental, G.market]) {
    if (map.size === 0) continue;
    if (map.has(key)) continue;
    map.clear();
  }
}

/** Keep native SDK env in sync with our resolved origin (overrides stale .cn). */
function syncLongbridgeHostEnv() {
  const http = getLongbridgeHttpUrl();
  const ws = getLongbridgeQuoteWsUrl();
  process.env.LONGBRIDGE_HTTP_URL = http;
  process.env.LONGBRIDGE_QUOTE_WS_URL = ws;
}

export async function getQuoteCtx(): Promise<QuoteCtx> {
  assertLongbridgeCircuitClosed();
  // Process-wide singleton — do not key by per-user BYOK fingerprint.
  const creds = quoteSingletonCreds();
  const key = ctxCacheKey(creds);
  dropStaleLbMaps(key);
  const hit = G.quote.get(key);
  if (hit) return hit;

  return withGlobalCtxCreate(async () => {
    assertLongbridgeCircuitClosed();
    dropStaleLbMaps(key);
    const again = G.quote.get(key);
    if (again) return again;
    try {
      const lb = await loadLb();
      const ctx = await withTimeout(
        (async () => {
          const config = await makeLongbridgeConfig(lb, creds);
          return lb.QuoteContext.new(config);
        })(),
        LB_CTX_CREATE_MS,
        `Longbridge QuoteContext timeout after ${LB_CTX_CREATE_MS}ms`,
      );
      G.quote.set(key, ctx);
      return ctx;
    } catch (err) {
      noteLongbridgeFailure(err);
      // Orphaned port from a prior crash — brief wait then one retry.
      const msg = err instanceof Error ? err.message : String(err);
      if (/address already in use|failed to bind callback server/i.test(msg)) {
        await new Promise((r) => setTimeout(r, 1500));
        dropStaleLbMaps(key);
        if (G.quote.size > 0) {
          return G.quote.values().next().value as QuoteCtx;
        }
        try {
          const lb = await loadLb();
          const ctx = await withTimeout(
            (async () => {
              const config = await makeLongbridgeConfig(lb, creds);
              return lb.QuoteContext.new(config);
            })(),
            LB_CTX_CREATE_MS,
            `Longbridge QuoteContext timeout after ${LB_CTX_CREATE_MS}ms`,
          );
          G.quote.set(key, ctx);
          return ctx;
        } catch (err2) {
          noteLongbridgeFailure(err2);
          mapConnError(err2);
        }
      }
      mapConnError(err);
    }
  });
}

/** @deprecated Prefer getQuoteCtx */
export const getCtx = getQuoteCtx;

/**
 * Decimal → number. Accepts SDK Decimal objects (`{ toNumber() }`) as well as
 * primitives, since some endpoints serialize decimals as plain strings.
 */
export function dec(
  v: { toNumber(): number } | number | string | null | undefined,
): number {
  if (v == null) return 0;
  if (typeof v === "object") {
    try {
      return v.toNumber();
    } catch {
      return Number(String(v)) || 0;
    }
  }
  return Number(v) || 0;
}

/** Map UI locale to Longbridge language id (default keeps SDK default). */
export function lbLanguage(locale?: string): LbLanguageId {
  const l = (locale || "").toLowerCase();
  if (l.startsWith("zh-cn")) return 0;
  if (l.startsWith("zh")) return 1;
  if (l === "en") return 2;
  return "default";
}

/**
 * One ContentContext per credential fingerprint (not per language).
 * Language is fixed at first create to avoid blowing the connection quota.
 */
export async function getContentCtx(_language: LbLanguageId = "default") {
  const creds = quoteSingletonCreds();
  const key = ctxCacheKey(creds);
  dropStaleLbMaps(key);
  const hit = G.content.get(key);
  if (hit) return hit;

  return withGlobalCtxCreate(async () => {
    dropStaleLbMaps(key);
    const again = G.content.get(key);
    if (again) return again;
    try {
      const lb = await loadLb();
      // Prefer zh-CN for this product; quota cannot afford per-locale sockets.
      const ctx = lb.ContentContext.new(
        await makeLongbridgeConfig(lb, creds, 0),
      );
      G.content.set(key, ctx);
      trimFpMap(G.content, MAX_FP);
      return ctx;
    } catch (err) {
      mapConnError(err);
    }
  });
}

export async function getFundamentalCtx(_language: LbLanguageId = "default") {
  const creds = quoteSingletonCreds();
  const key = ctxCacheKey(creds);
  dropStaleLbMaps(key);
  const hit = G.fundamental.get(key);
  if (hit) return hit;

  return withGlobalCtxCreate(async () => {
    dropStaleLbMaps(key);
    const again = G.fundamental.get(key);
    if (again) return again;
    try {
      const lb = await loadLb();
      const ctx = lb.FundamentalContext.new(
        await makeLongbridgeConfig(lb, creds, 0),
      );
      G.fundamental.set(key, ctx);
      trimFpMap(G.fundamental, MAX_FP);
      return ctx;
    } catch (err) {
      mapConnError(err);
    }
  });
}

/** Index constituents — at most one MarketContext (same callback-port constraint). */
export async function getMarketCtx(): Promise<MarketCtx> {
  const creds = quoteSingletonCreds();
  const key = ctxCacheKey(creds);
  dropStaleLbMaps(key);
  const hit = G.market.get(key);
  if (hit) return hit;

  return withGlobalCtxCreate(async () => {
    dropStaleLbMaps(key);
    const again = G.market.get(key);
    if (again) return again;
    try {
      const lb = await loadLb();
      const ctx = lb.MarketContext.new(await makeLongbridgeConfig(lb, creds));
      G.market.set(key, ctx);
      return ctx;
    } catch (err) {
      mapConnError(err);
    }
  });
}

export function strOrUndef(v: unknown): string | undefined {
  if (v == null || v === "") return undefined;
  return String(v);
}

function unixToNaiveDate(
  lb: LbModule,
  unixSec: number,
): InstanceType<LbModule["NaiveDate"]> {
  const d = new Date(unixSec * 1000);
  return new lb.NaiveDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

function mapLbCandles(
  sticks: {
    timestamp: { getTime(): number };
    open: { toNumber(): number } | null;
    high: { toNumber(): number } | null;
    low: { toNumber(): number } | null;
    close: { toNumber(): number } | null;
    volume?: number | null;
  }[],
  from: number,
  to: number,
): OhlcvBar[] {
  return sticks
    .map((c) => ({
      time: Math.floor(c.timestamp.getTime() / 1000),
      open: dec(c.open),
      high: dec(c.high),
      low: dec(c.low),
      close: dec(c.close),
      volume: c.volume ?? 0,
    }))
    .filter((b) => b.time >= from && b.time <= to)
    .sort((a, b) => a.time - b.time);
}

export type LbTradeSession = "intraday" | "all";

/** Longbridge: 0 = regular/intraday only; 100 = pre + regular + post + overnight. */
function lbTradeSessionCode(session: LbTradeSession): number {
  return session === "all" ? 100 : 0;
}

/**
 * Cap Longbridge candle attempts so a hung `socket/token` Connect does not
 * burn the whole client 12s budget before Futu/Finnhub failover.
 */
const LB_CANDLE_ATTEMPT_MS = 5_000;

export async function fetchLbHistoryBars(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  period: number,
  tradeSession: LbTradeSession = "intraday",
  adjust: PriceAdjust = "forward",
): Promise<OhlcvBar[]> {
  if (assetType === "crypto") {
    throw new MarketDataError("Longbridge crypto candles unsupported", "longbridge");
  }
  assertLongbridgeCircuitClosed();
  try {
    return await withTimeout(
      fetchLbHistoryBarsUnbounded(
        symbol,
        assetType,
        from,
        to,
        period,
        tradeSession,
        adjust,
      ),
      LB_CANDLE_ATTEMPT_MS,
      `Longbridge candles timeout after ${LB_CANDLE_ATTEMPT_MS}ms`,
    );
  } catch (err) {
    noteLongbridgeFailure(err);
    const msg = err instanceof Error ? err.message : String(err);
    if (/timeout/i.test(msg)) {
      throw new MarketDataError(msg, "longbridge");
    }
    throw err;
  }
}

async function fetchLbHistoryBarsUnbounded(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  period: number,
  tradeSession: LbTradeSession,
  adjust: PriceAdjust,
): Promise<OhlcvBar[]> {
  const normalized = normalizeSymbol(symbol, assetType);
  const lbSym = toLongbridgeSymbol(normalized, assetType);
  const lb = await loadLb();
  const ctx = await getQuoteCtx();
  const start = unixToNaiveDate(lb, from);
  const end = unixToNaiveDate(lb, to);
  const sessionCode = lbTradeSessionCode(tradeSession);
  // SDK AdjustType: 0 = NoAdjust, 1 = ForwardAdjust (no backward option).
  const adjustCode = adjust === "none" ? 0 : 1;

  try {
    const sticks = await ctx.historyCandlesticksByDate(
      lbSym,
      period,
      adjustCode,
      start,
      end,
      sessionCode,
    );
    const bars = mapLbCandles(sticks, from, to);
    if (bars.length) return bars;
  } catch (err) {
    console.warn(
      "[longbridge] historyCandlesticksByDate failed, fallback to candlesticks:",
      err instanceof Error ? err.message : err,
    );
  }

  // Fallback: latest-N window (works near "now", not deep history)
  const daySpan = Math.max(1, Math.ceil((to - from) / 86400));
  // Period enum: Min_1=1, Min_5=4, Day=14 — minute periods need denser counts
  const barsPerDay =
    period === 1 ? 420 : period === 4 ? 84 : period < 14 ? 50 : 1;
  const count = Math.min(1000, daySpan * barsPerDay + 20);
  const sticks = await ctx.candlesticks(lbSym, period, count, adjustCode, sessionCode);
  const bars = mapLbCandles(sticks, from, to);
  if (!bars.length) {
    throw new MarketDataError(
      `Longbridge has no candles for ${lbSym} in ${from}-${to}`,
      "longbridge",
    );
  }
  return bars;
}
