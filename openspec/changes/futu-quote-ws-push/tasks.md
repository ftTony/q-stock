# Tasks

## 1. OpenSpec + client

- [x] 1.1 Propose artifacts validated
- [x] 1.2 `futu_http` WS auth/refresh helpers + `futu_quote_ws` client (auth, diff subscribe, reconnect)
- [x] 1.3 Message mappers QUOTE / ORDER_BOOK / TICKER → browser ops; unit tests for map + auth payload

## 2. Hub

- [x] 2.1 Wire hub subscribe/unsubscribe → upstream sets; indices seed; `hello.push` from live state
- [x] 2.2 REST poll only when upstream not live; depth/trades soft on permission gaps

## 3. Verify

- [x] 3.1 pytest mappers + smoke; docs architecture / market-trading-tech
