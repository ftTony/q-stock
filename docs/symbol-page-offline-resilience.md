# 个股页：断网 / 重连 / 并发韧性

> 范围：浏览器断网提示、主路径空态与重试、恢复后 scoped 同步、避免重连风暴。  
> 约束：不拖累个股首屏（banner 分包 + idle 挂载）。  
> 更新：2026-12

---

## 1. 目标（对应需求 1–4）

| # | 需求 | 做法 |
|---|---|---|
| 1 | 断网友好提示 | 顶栏条：离线显示缓存说明；恢复显示「正在同步」 |
| 2 | 主路径空态 | 无 K 线 / 无报价且离线或请求失败 → 文案 +「重试」 |
| 3 | 恢复策略 | RQ `refetchOnReconnect: true`；离线→在线时主动刷当前标的 |
| 4 | 高并发 / 不风暴 | 重连只 refetch **当前** symbol 的 `quote` + `candles` |

---

## 2. 行为说明

### 2.1 全局离线条

- **组件：** `NetworkStatusBanner`（`src/components/layout/network-status-banner.tsx`）
- **挂载：** `NetworkStatusBannerHost` → `MainAppShell`
  - 已离线：立即挂载
  - 在线：`requestIdleCallback`（timeout 5s）后再挂载，避免抢首屏 JS
  - `dynamic(..., { ssr: false })` 独立 chunk
- **文案：** `common.networkOfflineBanner` / `common.networkOnlineSyncing`（缺 key 时英文 fallback）
- **监听：** `navigator.onLine` + `online` / `offline`（`useNetworkOnline`）  
  与报价条「实时/延迟/已断开」芯片不同：芯片跟 **WS**，条跟 **浏览器网络**。

### 2.2 主路径空态 + 重试（错误分流）

| 区域 | 条件 | UI |
|---|---|---|
| K 线 | 无 bars 且失败/离线 | 按 `DataFetchKind` 文案 + 重试 → `refetchCandles` |
| 报价条 | 无 quote 且失败/离线 | 同上 + 重试 → `refetchQuote` |

`classifyDataFetchError` 分流：

| kind | 含义 | 文案 key（图表 / 报价） |
|---|---|---|
| `offline` | 浏览器断网 | `chartOfflineEmpty` / `quoteOfflineEmpty` |
| `credentials` | 503 / `NO_CREDENTIALS` | `chartCredentialsEmpty` / … → 可走凭证空态组件 |
| `timeout` | 超时 / Failed to fetch | `chartTimeoutEmpty` / `quoteTimeoutEmpty` |
| `generic` | 其它 | `chartFetchEmpty` / `quoteFetchEmpty` |

有缓存时仍正常画图/出价；缺 key 时英文 fallback（`DATA_FETCH_EMPTY_EN`）。

### 2.2b 缓存「截至」时间

- 有报价且（浏览器离线 **或** feed 为 delayed/offline）时，报价条状态芯片旁显示 `dataAsOf`（如「数据截至 10:12」）。
- 时间来自 quote `timestamp` 或 RQ `dataUpdatedAt`。

### 2.3 恢复同步

1. QueryClient 默认 `refetchOnReconnect: true`（`src/lib/query/client.ts`）。
2. Banner 从离线切回在线时调用  
   `refetchActiveSymbolOnReconnect(qc)`（`src/lib/network/refetch-symbol-on-reconnect.ts`）：
   - 读 workbench `identity`
   - 仅 `type: "active"` 且 key 为当前 `symbol` 的 `quote` / `candles`
3. WS：原有 `useQuoteChannels` 重连；降级时 HTTP 轮询加密（约 5s）。

### 2.4 历史 K 线（左滑）与软刷新

- **问题：** 软刷新 / 分时轮询用「最近窗口」整表替换，会冲掉 `loadMore` 拉到的更早 K 线，表现为拖不动历史。
- **修复：** `mergeCandleBars` — 保留 `time < next[0]` 的旧棒；`loadMore` 瞬时失败不再把 `hasMore` 永久关掉。

### 2.5 并发边界（刻意不做的）

- **不做** 恢复时全量 `invalidateQueries()`。
- 搜索列表 quotes：`refetchOnReconnect: false`，避免热门列表批量重打。
- 新闻 / 财报 / 自选：靠各自 staleTime 与用户操作，不在重连瞬间扇出。

---

## 3. 关键文件

| 文件 | 作用 |
|---|---|
| `hooks/use-network-online.ts` | 浏览器 online/offline |
| `components/layout/network-status-banner.tsx` | 离线 / 同步条 |
| `components/layout/network-status-banner-host.tsx` | idle / 离线再挂载 |
| `lib/network/refetch-symbol-on-reconnect.ts` | scoped refetch |
| `lib/network/classify-data-fetch-error.ts` | 错误分流 |
| `lib/network/data-fetch-empty-label.ts` | 空态 key / 英文 fallback |
| `lib/symbol/merge-candle-bars.ts` | 软刷新保留历史 |
| `lib/query/client.ts` | `refetchOnReconnect: true` |
| `hooks/query/use-symbol-candles-query.ts` | merge + `candlesErrorKind` |
| `components/symbol/hooks/use-live-symbol-quote.ts` | `errorKind` / `updatedAt` |
| `components/symbol/chart/symbol-chart-section.tsx` | 分流空态 |
| `components/symbol/quote/symbol-quote-bar.tsx` | 分流空态 + as-of |
| `components/symbol/quote/symbol-feed-status.tsx` | 可选 asOf |
| `messages/*.json` | banner / empty / dataAsOf |

---

## 4. 首屏性能注意点

| 措施 | 说明 |
|---|---|
| Banner 动态 import | 不进个股主 chunk 关键路径 |
| Idle 挂载 Host | 正常在线进页不抢前几秒带宽 |
| 空态轻量 | 复用 `EmptyStateBlock` / caption，无新重视觉依赖 |
| 重连 scoped | 最多 2 类 active query（quote + candles） |

---

## 5. 手工验收

1. DevTools → Network → Offline：顶栏出现断网条；有缓存的标的仍显示价/图，芯片旁有「数据截至」。  
2. 冷标的（无缓存）Offline：图表/报价空态 +「重试」。  
3. 恢复 Online：条变为「正在同步…」约 2.8s；Network 仅见当前标的 quotes/candles（无搜索批量风暴）。  
4. 正常进个股：首屏瀑布中 banner chunk 应在 idle 之后（或 Offline 时才提前）。  
5. 日线/分时向左拖：应继续加载更早 K 线；软刷新后历史不应被截断。  
6. 断凭证 / 模拟超时：空态文案应分别为凭证类与超时类，而非一律「离线」。

---

## 6. 非目标

- Service Worker / App Shell 离线包  
- 全站所有 Tab（新闻/期权）的离线编辑  
- 服务端多活 HA（仍靠限流、缓存、Worker；本文只覆盖浏览器端降级）
