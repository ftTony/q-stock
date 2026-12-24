# Spec Delta

## Purpose

Moves Stripe checkout, customer portal, webhook, and billing events handling to FastAPI so payment flows are not owned by the Next BFF.

## ADDED Requirements

### Requirement: Checkout and portal on FastAPI
The system SHALL create Stripe Checkout / Customer Portal sessions from FastAPI endpoints compatible with existing frontend billing entry points.

#### Scenario: Start checkout
- **WHEN** an authenticated user starts checkout after migration
- **THEN** FastAPI returns a session URL/id and Next `/api/billing/checkout` is removed

### Requirement: Webhook verification and idempotency
The system SHALL verify Stripe webhook signatures and process events idempotently (duplicate deliveries MUST NOT double-apply entitlements).

#### Scenario: Duplicate webhook
- **WHEN** Stripe delivers the same event id twice
- **THEN** the second delivery is acknowledged without applying entitlement changes again

### Requirement: Fast webhook ack
The system SHALL acknowledge webhooks quickly; heavy work MUST NOT block the request path beyond signature verify + durable enqueue or short transactional write.

#### Scenario: Webhook received
- **WHEN** a valid webhook arrives
- **THEN** the HTTP response succeeds promptly after verify + record, without long provider fan-out on the same request
