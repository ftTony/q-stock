# Design

## Context

见 proposal.md — Why。已有路由与 `MarketsRankDetail` 骨架、三榜「更多」入口；产品选定 **扫榜优先**（非跳板）。

## Goals / Non-Goals

**Goals:**

- URL 可分享的单榜深页；市场/榜种芯片驱动 query
- 客户端列排序辅助扫榜；30→50 有界加载
- 降级/空态可读；行进个股

**Non-Goals:**

- 抽屉/页内撑开三栏；行业热力/新闻/AI；服务端新榜协议

## Decisions

1. **路由保持** `/markets/ranks` + query，不新开 `/markets/ranks/[board]`  
   - 切换榜种不整段 remount 布局；query 足够分享。

2. **排序在客户端**  
   - 已加载行上排；避免为排序再打券商。数据源顺序为默认。

3. **再加载=提高 limit 重拉单榜**（或一次 50）  
   - 小机友好：优先「首次 30，再点一次到 50」；不无限滚。

4. **降级提示**读 `/api/ranks` 的 `source` / `degraded`  
   - 展示中性一句；不暴露券商堆栈。

## Risks / Trade-offs

- [客户端排序与「再加载」后顺序重置] → 加载后清排序或保持当前列排序状态并重排。  
- [OpenAPI 仍挂] → 富途官方榜 / popular 兜底；深页必须可降级展示。  

## Migration Plan

纯前端增强现有页；无数据迁移。回滚保留摘要三榜「更多」链到旧骨架即可。
