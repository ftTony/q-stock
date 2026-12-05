# symbol-client-json-cache

## ADDED Requirements

### Requirement: News and press client cache

The symbol workbench SHALL hydrate news and press payloads from the bounded symbol JSON cache (memory + IndexedDB) when the user revisits the same symbol within TTL, then silently revalidate from the network without showing a full-tab loading state when a fresh cache hit exists.

#### Scenario: Soft-nav back to symbol shows cached news

- **WHEN** the user returns to a symbol whose news was fetched within the news TTL
- **THEN** the news list is shown from cache before or without waiting for the network response
- **AND** a background fetch updates the list when newer data arrives

#### Scenario: Press hydrate on identity change

- **WHEN** the symbol identity changes and a press cache entry exists within TTL
- **THEN** press items are applied to tab state and marked loaded
- **AND** a silent revalidate is scheduled when the press tab (or stack news/press path) is active

### Requirement: Options meta and chain client cache

Options meta and chain queries SHALL use the same symbol JSON cache with keys that exclude live spot price. Cache hits MAY populate React Query `initialData` / `setQueryData` so revisiting the same expiry does not flash an empty chain skeleton when cached data exists.

#### Scenario: Reopen same expiry uses cache

- **WHEN** the user opens Derivatives for a symbol and expiry already cached within chain TTL
- **THEN** the chain renders from cache while a network revalidate may run
- **AND** quote ticks do not change the cache key or remount the chain query

#### Scenario: Meta cache independent of expiry

- **WHEN** options meta (expiries / unavailable) was cached within meta TTL
- **THEN** meta is available without waiting for a full chain fetch
