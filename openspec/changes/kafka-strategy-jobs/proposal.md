# Proposal: Kafka strategy jobs

## Why

Strategy replay / lab / mining today rely on Worker table-scan of Postgres `pending` rows. Introducing Kafka as the wake-up bus cuts poll latency and matches the documented event-bus target, while keeping DB status as the source of truth.

## What changes

- Compose Kafka (KRaft) under `profile: full`; `KAFKA_BROKERS` enables produce/consume.
- Thin `aiokafka` producer/consumer with JSON envelopes (`event_id`, `job_id`, `kind`).
- API produces after commit on replay / lab / mining enqueue.
- Worker consumes strategy topics and runs existing `run_*_job`; table-scan remains fallback.
- Optional `strategy.job.completed` log-level produce after finish.

## Non-goals

- Market quote ticks on Kafka
- Alert/push/trading.filled topics
- Microservice split; replacing Redis cache role

## Capabilities

- `kafka-strategy-jobs`: strategy job messaging via Kafka with DB claim idempotency
