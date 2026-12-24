# Spec Delta: kafka-strategy-jobs

## ADDED Requirements

### Requirement: Strategy job requests are published to Kafka when configured
When `KAFKA_BROKERS` is set, after a strategy replay, lab, or mining job row is committed with status `pending`, the system SHALL publish a JSON envelope to the matching topic (`strategy.replay.requested`, `strategy.lab.requested`, or `strategy.mining.requested`) containing `event_id`, `occurred_at`, `schema_version`, `job_id`, and `kind`. Publish failure MUST NOT fail the HTTP enqueue response or roll back the job row.

#### Scenario: Replay enqueue with Kafka enabled
- **WHEN** a client successfully enqueues a replay and Kafka brokers are configured
- **THEN** a message is produced on `strategy.replay.requested` with that replay's `job_id` and `kind` of `replay`

#### Scenario: Enqueue without Kafka
- **WHEN** `KAFKA_BROKERS` is empty
- **THEN** enqueue still persists a `pending` job and returns success without requiring a broker

### Requirement: Worker consumes strategy job topics idempotently
The Worker SHALL consume the strategy requested topics when Kafka is configured, invoke the existing job runners, and rely on Postgres claim (`pending` → `running`) for idempotency. The Worker SHALL retain table-scan fallback for `pending` jobs.

#### Scenario: Duplicate delivery
- **WHEN** the same `job_id` message is delivered twice
- **THEN** at most one successful claim proceeds; the second claim is a no-op

#### Scenario: Kafka unavailable
- **WHEN** brokers are down or unset
- **THEN** the Worker still completes `pending` jobs via periodic table scan
