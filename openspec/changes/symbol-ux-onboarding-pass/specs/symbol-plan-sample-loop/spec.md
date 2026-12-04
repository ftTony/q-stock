# Spec Delta

## Purpose

Provides a shortest path from an unbound plan state through applying one sample rule to a bound strategy that can run process-neutral simulation on the current symbol.

## ADDED Requirements

### Requirement: Sample rule is offered when unbound
When the user is signed in and Plan has no bound strategy, the plan surface MUST highlight one sample/template rule as the recommended first apply action (in addition to any other templates listed).

#### Scenario: Featured sample apply control
- **WHEN** a signed-in user opens unbound Plan and at least one template is available
- **THEN** one template is marked as the sample/first step with a primary apply control

#### Scenario: No templates fallback
- **WHEN** a signed-in user opens unbound Plan and no templates are available
- **THEN** the UI still offers a next step to open the strategy lab (no dead end)

### Requirement: Applying sample binds to current symbol
Applying the sample/template MUST copy or attach a strategy the user owns and bind it to the current symbol workbench plan context so subsequent replay/order CTAs become available.

#### Scenario: Apply then bound
- **WHEN** the user successfully applies the sample template on symbol S
- **THEN** Plan shows a bound strategy for S and exposes the existing replay and/or go-order actions per current product rules

### Requirement: Sample copy stays process-neutral
Sample names, descriptions, and success toasts MUST describe rules/process only and MUST NOT contain buy/sell recommendations or emotional diagnosis labels.

#### Scenario: Neutral wording
- **WHEN** sample template copy is shown in Plan
- **THEN** the text does not instruct the user to buy or sell the symbol
