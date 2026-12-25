import { fetchCandleFeatures } from "@/lib/ai/context/candle-features";
import { serverApiFetchJson } from "@/lib/api/server-fetch";
import type { ProcessPayload } from "@/lib/review/process-summary";
import { getMcpBearerToken, requireMcpUserId } from "@/mcp/auth";
import type { AssetType } from "@/lib/types";

const STRATEGY_TAKE = 40;
const POSITION_TAKE = 40;
const ORDER_TAKE = 30;
const REPLAY_TAKE = 5;

function asAssetType(v: string): AssetType {
  if (v === "stock" || v === "hk" || v === "crypto" || v === "cn") return v;
  throw new Error(`Invalid assetType: ${v}`);
}

function requireBearer(): string {
  requireMcpUserId();
  const bearer = getMcpBearerToken();
  if (!bearer) {
    throw new Error(
      "MCP Bearer required for this tool (hosted HTTP). Stdio without token cannot call authenticated FastAPI routes.",
    );
  }
  return bearer;
}

function pickReplayCost(result: unknown) {
  if (!result || typeof result !== "object") return null;
  const r = result as Record<string, unknown>;
  return {
    totalReturnPct:
      typeof r.totalReturnPct === "number" ? r.totalReturnPct : null,
    maxDrawdownPct:
      typeof r.maxDrawdownPct === "number" ? r.maxDrawdownPct : null,
    tradeCount: typeof r.tradeCount === "number" ? r.tradeCount : null,
    buyHoldReturnPct:
      typeof r.buyHoldReturnPct === "number" ? r.buyHoldReturnPct : null,
    winRate: typeof r.winRate === "number" ? r.winRate : null,
  };
}

export async function getChartFeatures(input: {
  symbol: string;
  assetType: string;
  fromMs?: number;
  toMs?: number;
}) {
  requireMcpUserId();
  const symbol = String(input.symbol || "").trim().toUpperCase();
  if (!symbol) throw new Error("symbol is required");
  const assetType = asAssetType(input.assetType);
  const features = await fetchCandleFeatures({
    symbol,
    assetType,
    fromMs: input.fromMs,
    toMs: input.toMs,
  });
  return { symbol, assetType, features };
}

type StrategySummaryRow = {
  id: string;
  name?: string;
  isTemplate?: boolean;
  [key: string]: unknown;
};

export async function getStrategySummary(input: {
  strategyId?: string;
  locale?: string;
}): Promise<{
  templates?: StrategySummaryRow[];
  strategies: StrategySummaryRow[];
}> {
  requireBearer();
  void input.locale;

  if (input.strategyId) {
    const data = await serverApiFetchJson<{ strategy: StrategySummaryRow }>(
      `/api/v1/strategies/${encodeURIComponent(input.strategyId)}`,
      { auth: true },
    );
    return { strategies: [data.strategy] };
  }

  const data = await serverApiFetchJson<{
    templates?: StrategySummaryRow[];
    strategies?: StrategySummaryRow[];
  }>(`/api/v1/strategies`, { auth: true });

  return {
    templates: (data.templates ?? []).slice(0, 20),
    strategies: (data.strategies ?? []).slice(0, STRATEGY_TAKE),
  };
}

export async function getReplaySummary(input: {
  strategyId: string;
  symbol?: string;
}) {
  requireBearer();
  const strategyId = String(input.strategyId || "").trim();
  if (!strategyId) throw new Error("strategyId is required");

  const [strategyRes, replayRes] = await Promise.all([
    serverApiFetchJson<{ strategy: Record<string, unknown> }>(
      `/api/v1/strategies/${encodeURIComponent(strategyId)}`,
      { auth: true },
    ),
    serverApiFetchJson<{
      replays: Array<Record<string, unknown>>;
    }>(`/api/v1/strategies/${encodeURIComponent(strategyId)}/replay`, {
      auth: true,
    }),
  ]);

  const symbol = input.symbol?.trim().toUpperCase();
  let replays = replayRes.replays ?? [];
  if (symbol) {
    replays = replays.filter(
      (r) => String(r.symbol || "").toUpperCase() === symbol,
    );
  }
  replays = replays.slice(0, REPLAY_TAKE);

  const s = strategyRes.strategy;
  return {
    strategy: {
      id: s.id,
      name: s.name,
      isTemplate: s.isTemplate,
    },
    replays: replays.map((r) => ({
      id: r.id,
      symbol: r.symbol,
      assetType: r.assetType,
      status: r.status,
      rangeFrom: r.rangeFrom,
      rangeTo: r.rangeTo,
      createdAt: r.createdAt,
      cost: pickReplayCost(r.result),
      error: r.error,
    })),
  };
}

export async function getPaperSnapshot(input: {
  accountType?: "cash" | "margin";
}) {
  requireBearer();
  const accountType = input.accountType === "margin" ? "margin" : "cash";
  const qs = new URLSearchParams({ accountType });

  const [accountData, positionsData, ordersData] = await Promise.all([
    serverApiFetchJson<{
      account: {
        id: string;
        cashBalance: number;
        currency: string;
        reportingCurrency?: string;
      };
    }>(`/api/v1/trading/account?${qs}`, { auth: true }),
    serverApiFetchJson<{
      positions: Array<{
        symbol: string;
        assetType: string;
        qty: number;
        avgCost: number;
      }>;
    }>(`/api/v1/trading/positions?${qs}`, { auth: true }),
    serverApiFetchJson<{
      orders: Array<{
        id: string;
        symbol: string;
        side: string;
        status: string;
        qty: number;
        filledPrice: number | null;
        createdAt: string;
        strategyId: string | null;
      }>;
    }>(`/api/v1/trading/orders?${qs}`, { auth: true }),
  ]);

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const todayOrders = (ordersData.orders ?? [])
    .filter((o) => new Date(o.createdAt).getTime() >= start.getTime())
    .slice(0, ORDER_TAKE);

  const acct = accountData.account;
  return {
    accountType,
    account: {
      id: acct.id,
      cashBalance: acct.cashBalance,
      currency: acct.currency,
      reportingCurrency: acct.reportingCurrency,
    },
    positions: (positionsData.positions ?? [])
      .slice(0, POSITION_TAKE)
      .map((p) => ({
        symbol: p.symbol,
        assetType: p.assetType,
        qty: Number(p.qty),
        avgCost: Number(p.avgCost),
      })),
    todayOrders: todayOrders.map((o) => ({
      id: o.id,
      symbol: o.symbol,
      side: o.side,
      status: o.status,
      qty: Number(o.qty),
      filledPrice: o.filledPrice != null ? Number(o.filledPrice) : null,
      createdAt: o.createdAt,
      strategyId: o.strategyId,
    })),
  };
}

export async function getProcessSummary(input: {
  period?: "day" | "week";
}) {
  requireBearer();
  const period = input.period === "week" ? "week" : "day";
  return serverApiFetchJson<ProcessPayload>(
    `/api/v1/review/process?period=${encodeURIComponent(period)}`,
    { auth: true },
  );
}

export const MCP_TOOL_NAMES = [
  "get_chart_features",
  "get_strategy_summary",
  "get_replay_summary",
  "get_paper_snapshot",
  "get_process_summary",
] as const;
