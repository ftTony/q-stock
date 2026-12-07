# market-trading-calendar

## ADDED Requirements

### Requirement: Trading calendar data for equity venues

The system SHALL obtain trading-day calendars for US, HK, and CN (via SH) markets from Futu `trading-days`, covering at least a rolling window around “today”, and SHALL persist them in a bounded cache.

#### Scenario: Holiday weekday excluded from calendar

- **WHEN** the venue-local calendar date is a weekday but absent from the warmed trading-day set for that market
- **THEN** venue session status SHALL be `closed` with reason `holiday` (not treated as a regular open session)

#### Scenario: Calendar unavailable soft-fallback

- **WHEN** Futu credentials are missing, the request fails, or the in-memory calendar does not yet cover the queried date
- **THEN** session helpers SHALL fall back to weekend + clock-only behavior without throwing

### Requirement: Half-day sessions

The system SHALL honor Futu `trade_date_type` and shortened `trade_second` when deciding open vs early close.

#### Scenario: Morning-only trade day afternoon

- **WHEN** the trading day is typed `MORNING` and the venue clock is past the morning continuous session
- **THEN** venue session status SHALL NOT report a regular afternoon open (use `early_close` or closed as appropriate)

#### Scenario: Whole day with shortened trade seconds

- **WHEN** the day is present as `WHOLE` but `trade_second` implies an earlier close than the standard full session, and the clock is past that implied close
- **THEN** venue session status SHALL report `early_close` (or closed) rather than regular open

### Requirement: Sync consumers keep working

Call sites that use synchronous session helpers SHALL continue to work without mandatory async rewrites; calendar refresh SHALL happen off the hot UI path (warm/cache/worker).

#### Scenario: Chart live-session flag on a holiday

- **WHEN** the calendar marks today as a non-trading day for the symbol’s venue and the clock is within normal weekday hours
- **THEN** `isAssetSessionOpen` for that equity venue SHALL be false
