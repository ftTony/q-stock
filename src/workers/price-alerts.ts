/**
 * @deprecated Prefer `python -m app.worker` (`npm run worker`).
 * Keep `npm run worker:node` only for strategy job drain emergencies.
 * Do not run Node + Python workers together.
 */
import { PrismaClient } from "@prisma/client";
import {
  isAlertThresholdHit,
  nextPriceAlertAction,
} from "../lib/alerts/threshold";
import { tickWatchlistDigest } from "../lib/digest/run-watchlist-digest";
import { tickWatchlistClosePush } from "../lib/push/run-watchlist-close-push";
import { writeDailySitemapFile } from "../lib/seo/write-daily-sitemap";
import { isUsMidnightWindow } from "../lib/market/session";
import { getQuote } from "../lib/market";
import { withUserMarket } from "../lib/market/with-user-market";
import type { AssetType } from "../lib/types";
import {
  resolveAlertMailTransport,
  sendAlertEmail,
} from "../lib/email";
import {
  fillPendingOrder,
  shouldTriggerPending,
  TradingError,
} from "../lib/trading/execute";
import { recordTradeNotify } from "../lib/trading/trade-notify";
import { startQuoteWsServer } from "./quote-ws";

const prisma = new PrismaClient();

const intervalMs = Number(process.env.ALERT_POLL_INTERVAL_MS || 45000);

async function tickAlerts() {
  // active: armed; triggered: fired, wait until price leaves breach then re-arm
  const alerts = await prisma.priceAlert.findMany({
    where: { status: { in: ["active", "triggered"] } },
    include: { user: { select: { id: true, email: true } } },
    take: 400,
    orderBy: { updatedAt: "asc" },
  });

  if (!alerts.length) {
    console.info(`[alerts] no watch alerts @ ${new Date().toISOString()}`);
    return;
  }

  const byUser = new Map<string, typeof alerts>();
  for (const a of alerts) {
    const list = byUser.get(a.userId) ?? [];
    list.push(a);
    byUser.set(a.userId, list);
  }

  for (const [userId, userAlerts] of byUser) {
    const unique = new Map<
      string,
      { symbol: string; assetType: AssetType }
    >();
    for (const a of userAlerts) {
      unique.set(`${a.assetType}:${a.symbol}`, {
        symbol: a.symbol,
        assetType: a.assetType,
      });
    }

    const quotes = new Map<string, number>();
    await withUserMarket(userId, async () => {
      for (const item of unique.values()) {
        try {
          const q = await getQuote(item.symbol, item.assetType);
          quotes.set(`${item.assetType}:${item.symbol}`, q.price);
        } catch (err) {
          console.error(`[alerts] quote failed ${item.symbol}`, err);
        }
      }
    });

    for (const alert of userAlerts) {
      const price = quotes.get(`${alert.assetType}:${alert.symbol}`);
      if (price === undefined || Number.isNaN(price)) continue;

      const trigger = Number(alert.triggerPrice);
      const hit = isAlertThresholdHit(alert.condition, price, trigger);
      const action = nextPriceAlertAction(
        alert.status,
        hit,
        alert.frequency ?? "always",
        alert.triggeredAt,
      );

      if (action === "hold") continue;

      if (action === "rearm") {
        await prisma.priceAlert.update({
          where: { id: alert.id },
          data: { status: "active" },
        });
        console.info(
          `[alerts] re-armed ${alert.symbol} ${alert.condition} ${trigger} @ ${price}`,
        );
        continue;
      }

      try {
        const transport = await resolveAlertMailTransport(alert.userId);
        await sendAlertEmail({
          to: alert.user.email,
          symbol: alert.symbol,
          assetType: alert.assetType,
          condition: alert.condition,
          triggerPrice: trigger,
          currentPrice: price,
          transport,
        });

        await prisma.$transaction([
          prisma.priceAlert.update({
            where: { id: alert.id },
            data: { status: "triggered", triggeredAt: new Date() },
          }),
          prisma.alertDeliveryLog.create({
            data: {
              alertId: alert.id,
              userId: alert.userId,
              email: alert.user.email,
              price,
            },
          }),
        ]);

        console.info(
          `[alerts] triggered ${alert.symbol} ${alert.condition} ${trigger} @ ${price}`,
        );
      } catch (err) {
        console.error(`[alerts] delivery failed ${alert.id}`, err);
      }
    }
  }
}

async function tickPaperOrders() {
  const pending = await prisma.paperOrder.findMany({
    where: { status: "pending", type: { in: ["limit", "stop"] } },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  if (!pending.length) {
    console.info(`[trading] no pending orders @ ${new Date().toISOString()}`);
    return;
  }

  const byUser = new Map<string, typeof pending>();
  for (const o of pending) {
    const list = byUser.get(o.userId) ?? [];
    list.push(o);
    byUser.set(o.userId, list);
  }

  for (const [userId, orders] of byUser) {
    const unique = new Map<
      string,
      { symbol: string; assetType: AssetType }
    >();
    for (const o of orders) {
      unique.set(`${o.assetType}:${o.symbol}`, {
        symbol: o.symbol,
        assetType: o.assetType,
      });
    }

    const quotes = new Map<string, number>();
    await withUserMarket(userId, async () => {
      for (const item of unique.values()) {
        try {
          const q = await getQuote(item.symbol, item.assetType);
          quotes.set(`${item.assetType}:${item.symbol}`, q.price);
        } catch (err) {
          console.error(`[trading] quote failed ${item.symbol}`, err);
        }
      }
    });

    for (const order of orders) {
      const price = quotes.get(`${order.assetType}:${order.symbol}`);
      if (price === undefined || Number.isNaN(price) || !(price > 0)) continue;

      const hit = shouldTriggerPending({
        type: order.type as "limit" | "stop",
        side: order.side,
        price,
        limitPrice: order.limitPrice != null ? Number(order.limitPrice) : null,
        stopPrice: order.stopPrice != null ? Number(order.stopPrice) : null,
      });
      if (!hit) continue;

      try {
        const filled = await fillPendingOrder(order.id, price);
        if (filled) {
          console.info(
            `[trading] filled ${order.side} ${order.type} ${order.symbol} qty=${order.qty} @ ${price}`,
          );
        }
      } catch (err) {
        if (err instanceof TradingError) {
          await prisma.paperOrder.update({
            where: { id: order.id },
            data: {
              status: "rejected",
              rejectReason: err.message,
            },
          });
          await recordTradeNotify(prisma, {
            userId: order.userId,
            orderId: order.id,
            kind: "rejected",
            symbol: order.symbol,
            assetType: order.assetType,
            side: order.side,
            qty: Number(order.qty),
            rejectReason: err.message,
          });
          console.warn(`[trading] rejected ${order.id}: ${err.message}`);
        } else {
          console.error(`[trading] fill failed ${order.id}`, err);
        }
      }
    }
  }
}

/** Once per ET calendar day, only during 00:00–01:00 America/New_York. */
async function tickSeoSitemap() {
  if (!isUsMidnightWindow()) return;
  try {
    const result = await writeDailySitemapFile({ prisma });
    if (result.wrote) {
      console.info(`[seo] sitemap generated for ET day=${result.day}`);
    }
  } catch (err) {
    console.error("[seo] sitemap write failed", err);
  }
}

/** Last yesterday asOfDate successfully snapshotted in this process. */
let lastEquitySnapshotAsOf: string | null = null;

async function tickEquitySnapshots() {
  try {
    const {
      shouldRunDailyEquityJob,
      runYesterdayCashEquitySnapshots,
    } = await import("../lib/trading/equity-snapshot-cron");
    const now = new Date();
    if (!shouldRunDailyEquityJob(now, lastEquitySnapshotAsOf)) return;
    const result = await runYesterdayCashEquitySnapshots({ now });
    lastEquitySnapshotAsOf = result.asOfDate;
    console.info(
      `[equity-snapshot] asOf=${result.asOfDate} users=${result.users}`,
    );
  } catch (err) {
    console.error("[equity-snapshot] tick failed", err);
  }
}

async function tick() {
  await tickAlerts();
  await tickPaperOrders();
  try {
    const { tickJobs } = await import("@/lib/jobs/queue");
    const drained = await tickJobs({ strategyReplayLimit: 2 });
    if (drained.strategyReplay > 0) {
      console.info(
        `[jobs] strategy_replay drained=${drained.strategyReplay}`,
      );
    }
  } catch (err) {
    console.error("[jobs] tick failed", err);
  }
  await tickWatchlistDigest(prisma);
  await tickWatchlistClosePush(prisma);
  await tickSeoSitemap();
  await tickEquitySnapshots();
  await tickTradingCalendarWarm();
}

async function tickTradingCalendarWarm() {
  try {
    const {
      ensureTradingCalendarWarm,
      defaultTradingCalendarWindow,
      EQUITY_TRADE_MARKETS,
    } = await import("../lib/market/providers/futu-trading-days");
    const { fromYmd, toYmd } = defaultTradingCalendarWindow();
    await ensureTradingCalendarWarm(EQUITY_TRADE_MARKETS, fromYmd, toYmd);
  } catch (err) {
    console.error("[trading-calendar] warm failed", err);
  }
}

async function main() {
  console.info(`[worker] started, interval=${intervalMs}ms`);
  try {
    await startQuoteWsServer();
  } catch (err) {
    console.error("[worker] quote-ws failed to start", err);
  }
  for (; ;) {
    try {
      await tick();
    } catch (err) {
      console.error("[worker] tick error", err);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
