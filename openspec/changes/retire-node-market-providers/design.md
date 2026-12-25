# Design

## Approach

1. Fill Python gaps first (OKX, IPO, Fuyao) so cutting Node does not regress crypto/cn/IPO.
2. Retarget Node call sites to HTTP `/api/v1/market/*` or worker artifacts.
3. Extract UI types, delete `providers/` + dead `router` REGISTRY callers.

## Key decisions

- OKX: public market API always available (like TS); optional API key headers.
- Fuyao: enable when `FUYAO_API_KEY` or BYOK present (remove hard `False`).
- IPO: HK only; equity vendor chain longbridge → futu; skip finnhub.
- Home/markets SSR: short-TTL fetch to FastAPI (or cached home-snapshot endpoint) — no per-request provider fan-out in Next.
- MCP: keep Next transport; candles via internal FastAPI URL.

## Small-server

Bound list sizes; prefer cache TTL; sitemap remains worker precompute.
