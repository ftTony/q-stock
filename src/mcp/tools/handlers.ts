import { fetchCandleFeatures } from "@/lib/ai/context/candle-features";
import { prisma } from "@/lib/db";
import { buildProcessSummary } from "@/lib/review/process-summary";
import { serializeStrategy } from "@/lib/strategy/serialize";
import {
  ensureAccounts,
  serializeAccountFull,
} from "@/lib/trading/account";
import type { AssetType } from "@/lib/types";
import type { AccountType } from "@prisma/client";
import { requireMcpUserId } from "@/mcp/auth";

const STRATEGY_TAKE = 40;
const POSITION_TAKE = 40;
const ORDER_TAKE = 30;
const REPLAY_TAKE = 5;

function asAssetType(v: string): AssetType {
  if (v === "stock" || v === "hk" || v === "crypto" || v === "cn") return v;
  throw new Error(`Invalid assetType: ${v}`);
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

export async function getStrategySummary(input: {
  strategyId?: string;
  locale?: string;
}) {
  const userId = requireMcpUserId();
  const locale = input.locale || "en";

  if (input.strategyId) {
    const s = await prisma.strategy.findFirst({
      where: {
        id: input.strategyId,
        OR: [{ userId }, { isTemplate: true }],
      },
    });
    if (!s) throw new Error("Strategy not found");
    return { strategies: [serializeStrategy(s, locale)] };
  }

  const [templates, mine] = await Promise.all([
    prisma.strategy.findMany({
      where: { isTemplate: true },
      orderBy: { slug: "asc" },
      take: 20,
    }),
    prisma.strategy.findMany({
      where: { userId, isTemplate: false },
      orderBy: { updatedAt: "desc" },
      take: STRATEGY_TAKE,
    }),
  ]);

  return {
    templates: templates.map((s) => serializeStrategy(s, locale)),
    strategies: mine.map((s) => serializeStrategy(s, locale)),
  };
}

export async function getReplaySummary(input: {
  strategyId: string;
  symbol?: string;
}) {
  const userId = requireMcpUserId();
  const strategyId = String(input.strategyId || "").trim();
  if (!strategyId) throw new Error("strategyId is required");

  const strategy = await prisma.strategy.findFirst({
    where: {
      id: strategyId,
      OR: [{ userId }, { isTemplate: true }],
    },
    select: { id: true, name: true, isTemplate: true },
  });
  if (!strategy) throw new Error("Strategy not found");

  const symbol = input.symbol?.trim().toUpperCase();
  const replays = await prisma.strategyReplay.findMany({
    where: {
      strategyId,
      userId,
      ...(symbol ? { symbol } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: REPLAY_TAKE,
  });

  return {
    strategy: {
      id: strategy.id,
      name: strategy.name,
      isTemplate: strategy.isTemplate,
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
  const userId = requireMcpUserId();
  const accountType: AccountType =
    input.accountType === "margin" ? "margin" : "cash";

  const { cash, margin } = await ensureAccounts(userId);
  const account = accountType === "margin" ? margin : cash;
  const dto = await serializeAccountFull(account);

  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const [positions, todayOrders] = await Promise.all([
    prisma.paperPosition.findMany({
      where: { userId, accountType },
      take: POSITION_TAKE,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.paperOrder.findMany({
      where: {
        userId,
        accountType,
        createdAt: { gte: start },
      },
      orderBy: { createdAt: "desc" },
      take: ORDER_TAKE,
      select: {
        id: true,
        symbol: true,
        side: true,
        status: true,
        qty: true,
        filledPrice: true,
        createdAt: true,
        strategyId: true,
      },
    }),
  ]);

  return {
    accountType,
    account: {
      id: dto.id,
      cashBalance: dto.cashBalance,
      currency: dto.currency,
      reportingCurrency: dto.reportingCurrency,
    },
    positions: positions.map((p) => ({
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
  const userId = requireMcpUserId();
  const period = input.period === "week" ? "week" : "day";
  return buildProcessSummary({ userId, period });
}

export const MCP_TOOL_NAMES = [
  "get_chart_features",
  "get_strategy_summary",
  "get_replay_summary",
  "get_paper_snapshot",
  "get_process_summary",
] as const;
