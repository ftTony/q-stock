# Spec Delta

## Purpose

桌面个股工作台顶栏提供有上限的最近访问标的条，填补凭证跑马灯消失后的空白，并严格限制为本地导航 chrome，不触发多标的行情扇出。

## ADDED Requirements

### Requirement: Desktop recent symbol strip fills topbar middle
The system SHALL show a capped recent-symbols strip in the desktop symbol workbench topbar middle region, and SHALL NOT show that strip on H5 symbol chrome.

#### Scenario: Desktop symbol page shows strip when history exists
- **WHEN** the user is on a desktop symbol workbench page and at least one recent symbol is stored
- **THEN** the topbar middle region displays recent symbol tabs for navigation

#### Scenario: H5 does not show strip
- **WHEN** the user views the symbol page below the desktop breakpoint
- **THEN** the recent symbol strip is not shown

### Requirement: Split layout with credentials marquee
When the market-credentials marquee is visible, the recent strip and the marquee SHALL each occupy approximately half of the topbar middle region. When the marquee is not visible, the recent strip SHALL expand to fill the middle region.

#### Scenario: Marquee visible splits middle
- **WHEN** the credentials marquee is shown on the desktop symbol topbar
- **THEN** the recent strip and the marquee share the middle region at about 50%/50%

#### Scenario: Marquee hidden expands strip
- **WHEN** the credentials marquee is hidden (credentials configured or dismissed)
- **THEN** the recent strip uses the full middle region beside search and tools

### Requirement: LRU persistence with hard cap
The system SHALL persist recent symbols locally as `{ symbol, assetType }` entries with LRU ordering and a hard maximum of 8 entries. Visiting a symbol page SHALL record or promote that identity. Closing a tab SHALL remove that entry without forcing navigation away from the current page.

#### Scenario: Cap at eight
- **WHEN** the user visits more than eight distinct symbols
- **THEN** only the eight most recently visited identities remain in the strip

#### Scenario: Close current tab stays on page
- **WHEN** the user closes the tab for the currently viewed symbol
- **THEN** that identity is removed from the strip and the current page remains open

#### Scenario: Empty history hides strip
- **WHEN** no recent symbols are stored
- **THEN** the recent strip is not rendered

### Requirement: No multi-symbol market fan-out from the strip
The recent strip SHALL NOT subscribe to quote channels, batch-poll quotes, or prefetch candles/order-book/news for non-current symbols. Tabs SHALL display identity text only (no live price or change on the tab). Navigating via a tab SHALL use the existing single-symbol data path for the destination only.

#### Scenario: Eight recent tabs create no extra quote subscriptions
- **WHEN** eight recent symbols are listed while viewing one symbol
- **THEN** market push/poll traffic remains scoped to the current symbol path and does not fan out to the other seven for the strip

#### Scenario: Tab content has no live quote
- **WHEN** a recent tab is rendered
- **THEN** it shows ticker identity without live last price or percent change driven by strip-level market fetches

### Requirement: Recent tab context menu
The desktop recent strip SHALL provide a right-click context menu to rename the display label, copy the symbol code, move the tab left/right (disabled at edges), close the tab, and close other tabs. These actions SHALL NOT introduce market data subscriptions.

#### Scenario: Move left disabled at first tab
- **WHEN** the user opens the context menu on the leftmost recent tab
- **THEN** Move left is disabled and Move right remains available when more than one tab exists

#### Scenario: Close others keeps only the target
- **WHEN** the user chooses Close other tabs on a recent tab
- **THEN** only that tab identity remains in the recent strip
