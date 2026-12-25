# Spec Delta

## Purpose

Defines coalescing of concurrent identical candle fetches and stabler cache keys for default windows so historical K-line requests do not stampede providers on a small host.

## ADDED Requirements

### Requirement: Singleflight for identical candle misses
Concurrent candle fetches that share the same cache key MUST coalesce so that at most one provider fan-out runs for that key at a time; waiters SHALL receive the same result.

#### Scenario: Concurrent miss
- **WHEN** two requests miss cache for the same symbol/resolution/session/adjust/window key within the same process
- **THEN** only one upstream candle fetch is started and both responses share its outcome

### Requirement: Default windows use coarse cache keys
Default API candle windows (route-chosen `from`/`to` for common resolutions) SHALL map to cache keys that do not fragment on every second of wall-clock drift (e.g. bucketed bounds or resolution-day buckets).

#### Scenario: Near-identical default windows share cache
- **WHEN** two default-window daily candle requests for the same symbol occur seconds apart with only trivial `to` drift
- **THEN** they MAY share one cached payload rather than requiring two provider calls

### Requirement: Soft fail preserved
Candle fetch failures MUST continue to fail soft to the existing empty/error contract without wedging the Worker or API process.

#### Scenario: Provider failure
- **WHEN** all providers fail for a coalesced fetch
- **THEN** waiters receive the failure/empty outcome and the singleflight slot is released
