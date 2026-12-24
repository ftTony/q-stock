# Spec Delta

## Purpose

Moves AI analyze, chat, chart-read, compare, scenario, quota, review, and session APIs to FastAPI while preserving client-compatible contracts and bounding concurrency on small hosts.

## ADDED Requirements

### Requirement: AI endpoints on FastAPI
The system SHALL expose AI capabilities previously under Next `/api/ai/*` via FastAPI `/api/v1/ai/*` (or equivalent documented prefix) with compatible request/response shapes for existing frontend callers.

#### Scenario: Quota fetch
- **WHEN** the client requests AI quota after migration
- **THEN** FastAPI returns the quota payload and Next `/api/ai/quota` no longer exists

### Requirement: Streaming with concurrency cap
The system SHALL support streaming AI responses where the previous Next handlers streamed, and MUST limit concurrent AI streams per process (configurable, default ≤ 2) returning a clear error when saturated.

#### Scenario: Over capacity
- **WHEN** the concurrency limit is already reached and another stream is requested
- **THEN** the API rejects or queues with a bounded wait and does not unbounded-spawn model calls

### Requirement: Soft failure
The system SHALL fail soft on upstream AI provider errors (timeouts, 5xx) with a structured error body suitable for UI empty/error states, without crashing the API process.

#### Scenario: Provider timeout
- **WHEN** the upstream AI provider times out
- **THEN** the client receives an error response and the worker/API remains available for other routes
