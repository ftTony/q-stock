export const MCP_SOURCE = "q-stock" as const;

export const MCP_DISCLAIMER =
  "Not investment advice. Paper / process data only. Quotes and news are out of scope for this MCP.";

export type McpEnvelope<T> = {
  disclaimer: string;
  asOf: string;
  source: typeof MCP_SOURCE;
  data: T;
};

export function okEnvelope<T>(data: T, asOf = new Date()): McpEnvelope<T> {
  return {
    disclaimer: MCP_DISCLAIMER,
    asOf: asOf.toISOString(),
    source: MCP_SOURCE,
    data,
  };
}

export function envelopeText<T>(data: T, asOf?: Date): string {
  return JSON.stringify(okEnvelope(data, asOf));
}

export function errorText(message: string): string {
  return JSON.stringify({
    disclaimer: MCP_DISCLAIMER,
    asOf: new Date().toISOString(),
    source: MCP_SOURCE,
    error: message,
  });
}
