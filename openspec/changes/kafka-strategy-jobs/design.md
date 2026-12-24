# Design: Kafka strategy jobs

## Context

- Worker loop polls `StrategyReplay` / `StrategyLabReport` / `StrategyMiningJob` with `pending` status.
- Jobs already use atomic claim (`pending` → `running`).
- Redis remains cache/rate-limit/auth only.

## Decisions

1. **Kafka only when `KAFKA_BROKERS` set** — empty = producer/consumer no-op; scan-only mode unchanged.
2. **Message = job reference** — `{event_id, occurred_at, schema_version, job_id, kind}`; results stay in Postgres.
3. **Topics**: `strategy.replay.requested`, `strategy.lab.requested`, `strategy.mining.requested`; optional `strategy.job.completed`.
4. **Idempotency**: DB claim; duplicate Kafka deliveries are safe.
5. **Produce failures**: log only; do not roll back committed job rows (scan recovers).
6. **Compose**: Kafka under `profiles: [full]`; light stack unchanged.
7. **Client**: `aiokafka` for asyncio API + Worker.

## Flow

```text
API commit pending row → produce requested
Worker consume → run_*_job (claim) → done/failed
Kafka down → Worker tick still scans pending
```

## Risks

| Risk | Mitigation |
|---|---|
| Double work with scan + Kafka | Claim gate; when Kafka on, scan less often |
| Broker flap | No-op produce; scan fallback |
| Large payloads | Never put bars/results in Kafka |
