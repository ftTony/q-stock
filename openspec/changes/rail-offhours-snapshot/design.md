# Design

## Approach

Last-good Redis snapshots for rail depth / trades / capital. Live path writes on success; off-hours and soft-fail read with `source: cache-stale` + `asOf`.

## Cache

- Keys: `mkt:rail:{depth|trades|capital}:v1:{asset}:{SYM}`
- TTL 72h; payload includes `ts` (unix float)
- Non-empty writes only; memory fallback via existing `cache_set`

## API

- `GET /market/depth|trades|capital?snapshot_only=1` → skip broker, cache only
- Without flag: try broker → write → on fail/empty return stale if present

## Frontend

- Off-hours: one REST with `snapshot_only=1`; show data + stale chip or closed_session / no-snapshot copy
- Funds: same pattern; cold start without prior LB success stays empty with clear copy

## Constraints

- 1GB host: no unbounded maps; no off-hours LB Connect
- Capital write source remains Longbridge only
