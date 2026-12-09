# Spec Delta: user-chart-indicators

## ADDED Requirements

### Requirement: User can author TypeScript indicators
The product SHALL let a signed-in user create and edit personal indicator scripts in TypeScript that compute series from OHLCV bars in the browser.

#### Scenario: Create script
- **WHEN** the user creates a custom indicator with valid TypeScript source
- **THEN** it appears under 自定义 and can be added to the chart within the concurrent indicator bound

### Requirement: Scripts sync to the account
Custom indicator scripts SHALL persist on the server for the authenticated user and reload on other sessions after sync.

#### Scenario: Cross-device
- **WHEN** the user saves a script while signed in and later opens the library on another browser with the same account
- **THEN** the script is available after the client pulls from the API

### Requirement: Server does not execute user scripts
The API SHALL store and return script metadata/source only and MUST NOT evaluate user code on the server.

#### Scenario: Save only
- **WHEN** the user saves a script
- **THEN** the server validates size/count and stores text without running it

### Requirement: Python is coming soon
The UI MAY show a Python language option. Selecting Python SHALL NOT execute Python; the product SHALL show a coming-soon state.

#### Scenario: Select Python
- **WHEN** the user selects Python for a custom indicator
- **THEN** the editor shows a non-runnable coming-soon state and chart add remains unavailable for that language
