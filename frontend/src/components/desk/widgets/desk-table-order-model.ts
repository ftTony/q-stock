import type { AssetType } from "@/lib/types";

export const DESK_TABLE_ORDER_ROW_CAP = 8;

export type TableOrderSide = "buy" | "sell";
export type TableOrderKind = "market" | "limit";
export type TableOrderRowStatus = "idle" | "ok" | "err";

export type DeskTableOrderRow = {
  id: string;
  symbol: string;
  assetType: AssetType;
  side: TableOrderSide;
  type: TableOrderKind;
  qty: string;
  limitPrice: string;
  status: TableOrderRowStatus;
  message?: string;
};

export type ParsedTableOrderRow = {
  id: string;
  symbol: string;
  assetType: AssetType;
  side: TableOrderSide;
  type: TableOrderKind;
  qty: number;
  limitPrice?: number;
};

export type TableOrderParseError = {
  id: string;
  error: "emptySymbol" | "badQty" | "badPrice";
};

export function createTableOrderRow(): DeskTableOrderRow {
  return {
    id: `r-${Math.random().toString(36).slice(2, 9)}`,
    symbol: "",
    assetType: "stock",
    side: "buy",
    type: "market",
    qty: "1",
    limitPrice: "",
    status: "idle",
  };
}

export function parseTableOrderRow(
  row: DeskTableOrderRow,
): ParsedTableOrderRow | TableOrderParseError {
  const symbol = row.symbol.trim().toUpperCase();
  if (!symbol) return { id: row.id, error: "emptySymbol" };
  const qty = Number(row.qty);
  if (!(qty > 0) || !Number.isFinite(qty)) {
    return { id: row.id, error: "badQty" };
  }
  if (row.type === "limit") {
    const px = Number(row.limitPrice);
    if (!(px > 0) || !Number.isFinite(px)) {
      return { id: row.id, error: "badPrice" };
    }
    return {
      id: row.id,
      symbol,
      assetType: row.assetType,
      side: row.side,
      type: "limit",
      qty,
      limitPrice: px,
    };
  }
  return {
    id: row.id,
    symbol,
    assetType: row.assetType,
    side: row.side,
    type: "market",
    qty,
  };
}

export function isParsedTableOrderRow(
  value: ParsedTableOrderRow | TableOrderParseError,
): value is ParsedTableOrderRow {
  return !("error" in value);
}
