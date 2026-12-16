import type { UserBar } from "@/components/charts/indicators/chart-user-indicator-runtime";

export type UserIndicatorCalcRequest = {
  id: number;
  kind: "calc";
  source: string;
  bars: UserBar[];
};

export type UserIndicatorValidateRequest = {
  id: number;
  kind: "validate";
  source: string;
};

export type UserIndicatorRequest =
  | UserIndicatorCalcRequest
  | UserIndicatorValidateRequest;

export type UserIndicatorCalcOk = {
  id: number;
  kind: "calc";
  ok: true;
  rows: Array<Record<string, number | null | undefined>>;
};

export type UserIndicatorValidateOk = {
  id: number;
  kind: "validate";
  ok: true;
};

export type UserIndicatorErr = {
  id: number;
  kind: "calc" | "validate";
  ok: false;
  error: string;
  /** 1-based line in user source when known. */
  line?: number;
  column?: number;
};

export type UserIndicatorResponse =
  | UserIndicatorCalcOk
  | UserIndicatorValidateOk
  | UserIndicatorErr;
