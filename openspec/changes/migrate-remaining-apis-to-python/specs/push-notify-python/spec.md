# Spec Delta

## Purpose

Moves web-push VAPID public key and subscription CRUD to FastAPI so push notification registration is not owned by the Next BFF.

## ADDED Requirements

### Requirement: VAPID public key on FastAPI
The system SHALL expose the VAPID public key from FastAPI for the settings push UI.

#### Scenario: Fetch public key
- **WHEN** the client requests the VAPID public key after migration
- **THEN** FastAPI returns the key and Next `/api/push/vapid-public-key` is removed

### Requirement: Subscription CRUD on FastAPI
The system SHALL allow authenticated users to create, read, and delete push subscriptions via FastAPI with the same behavioral expectations as the previous Next handlers.

#### Scenario: Subscribe then unsubscribe
- **WHEN** a signed-in user POSTs a subscription and later DELETEs it
- **THEN** FastAPI persists then removes the subscription and subsequent Worker pushes omit that endpoint
