/**
 * Broker trading gateway (Phase 2).
 * Market data is FastAPI; live order placement will plug in here later.
 */

export type BrokerId = "longbridge" | "futu";

export type BrokerOrderRequest = {
  symbol: string;
  assetType: "stock" | "hk" | "crypto";
  side: "buy" | "sell";
  type: "market" | "limit" | "stop";
  qty: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
};

export type BrokerOrderResult = {
  brokerOrderId: string;
  status: string;
  raw?: unknown;
};

export interface BrokerGateway {
  readonly id: BrokerId;
  isConfigured(): boolean;
  placeOrder(req: BrokerOrderRequest): Promise<BrokerOrderResult>;
  cancelOrder(brokerOrderId: string): Promise<void>;
}

/** Phase 1: no live broker wired. Returns null so callers keep using paper trading. */
export function getBrokerGateway(): BrokerGateway | null {
  return null;
}

/** Reflects env presence only; trade wiring is still Phase 2. */
export function listBrokerGateways(): {
  id: BrokerId;
  configured: boolean;
  ready: boolean;
}[] {
  const lb = Boolean(
    process.env.LONGBRIDGE_APP_KEY?.trim() ||
      process.env.LONGBRIDGE_ACCESS_TOKEN?.trim(),
  );
  const futu = Boolean(process.env.FUTU_ACCESS_TOKEN?.trim());
  return [
    { id: "longbridge", configured: lb, ready: false },
    { id: "futu", configured: futu, ready: false },
  ];
}
