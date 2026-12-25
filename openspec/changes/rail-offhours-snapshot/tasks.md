# Tasks

- [x] 1. Add `rail_snapshot_cache.py` (depth/trades/capital keys, TTL 72h, write/read)
- [x] 2. Wire writes in `quote_ws` (ORDER_BOOK/TICKER) and `advanced` success paths
- [x] 3. `get_depth` / `get_trades` / `get_capital`: snapshot_only + fail→cache-stale
- [x] 4. API routes accept `snapshot_only` query
- [x] 5. Frontend: use-rail-depth + funds + rail UI badge + i18n
- [x] 6. Unit tests for cache and advanced fallback
- [x] 7. Futu REST seed for depth/trades/capital when cache miss (cold start / LB down)
