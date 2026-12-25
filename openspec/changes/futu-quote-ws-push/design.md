# Design

## Context

见 `proposal.md`。浏览器协议已支持 push；缺口在 Worker 上游。

## Goals / Non-Goals

**Goals:** 富途真推 quote + indices + depth/trades；失败 REST 兜底；`hello.push` 如实。

**Non-Goals:** OpenD、长桥推送、K 线推送、改前端协议。

## Decisions

1. **云 Quote WS**（非 OpenD）：与现 REST appkey 同一套身份；WS 签名原文 `{ts}\n{nonce}\nWEBSOCKET\nws/auth`。
2. **Hub 驱动差量订阅**：多客户端同标的合并；上限 `QUOTE_WS_MAX_SUBSCRIPTIONS`。
3. **indices**：订各市场 `indices_for_market` 的 quote，聚合为 `op: indices`。
4. **push 语义**：上游 live → `push: true`；否则 false + poll。
5. **映射**：QUOTE→Quote；ORDER_BOOK→DepthBook；TICKER→TradeTick append。

## Risks

- 权限/配额不足 → 软降级，不空挂。
- A 股指数无 order_book → 盘口空态预期。
