# Spec Delta

## Purpose

Moves Longbridge and Futu OAuth start/callback flows to FastAPI so broker credential linking is owned by the Python API.

## ADDED Requirements

### Requirement: OAuth start on FastAPI
The system SHALL provide Longbridge and Futu OAuth start endpoints on FastAPI that redirect the user to the broker authorize URL, preserving locale/return context as today.

#### Scenario: User clicks Longbridge connect
- **WHEN** the settings page initiates Longbridge OAuth after migration
- **THEN** the start URL is served by FastAPI (directly or via rewrite) and Next `/api/oauth/longbridge/start` is removed

### Requirement: OAuth callback stores credentials server-side
The system SHALL handle broker OAuth callbacks on FastAPI, exchange the code, and store credentials server-side (encrypted) without exposing secrets to the client.

#### Scenario: Successful callback
- **WHEN** the broker redirects to the FastAPI callback with a valid code
- **THEN** credentials are stored for the user and the browser is redirected back to the app settings success path

### Requirement: Redirect URI documentation
The system SHALL document required OAuth redirect URI changes for operators when callback hosts move from Next to FastAPI.

#### Scenario: Operator checklist
- **WHEN** wave 4 is released
- **THEN** deployment docs list the new callback URLs that must be registered with Longbridge and Futu
