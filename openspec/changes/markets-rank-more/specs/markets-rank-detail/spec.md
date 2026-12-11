# Spec Delta

## Purpose

定义行情榜「更多」深页：用户在单一榜单内完成扫描与排序后再进入个股，保持中性文案与可分享 URL。

## ADDED Requirements

### Requirement: Rank more opens a single-board detail page
从行情页某一榜点击「更多」时，系统 SHALL 进入单榜深页，并带上对应 `assetType` 与 `board` 查询参数。

#### Scenario: From hot board more
- **WHEN** 用户在美股行情页热度榜点击「更多」
- **THEN** 打开 `/markets/ranks` 且 `assetType=stock`、`board=hot`，页面标题对应该榜

### Requirement: Primary task is scanning the board
深页主任务 SHALL 为浏览与比较当前榜列表；筛选/排序控件优先于次级导航装饰。

#### Scenario: First viewport focus
- **WHEN** 深页首屏完成加载
- **THEN** 可见：返回入口、当前榜标题、市场与榜种切换、可滚动榜表；不出现行业热力、新闻流或 AI 解读区块

### Requirement: Market and board chips sync URL
切换市场或榜种时，系统 SHALL 更新 URL 查询参数，使链接可分享且刷新后状态一致。

#### Scenario: Switch to losers
- **WHEN** 用户在深页选择「跌幅榜」
- **THEN** URL 的 `board` 变为 `losers`，列表与标题同步为跌幅榜

### Requirement: Column sort for scan
深页 SHALL 支持按价格、涨跌额、涨跌幅对当前已加载行排序（客户端即可）；默认保持数据源顺序。

#### Scenario: Sort by percent descending
- **WHEN** 用户点击涨跌幅列表头切换为降序
- **THEN** 当前列表按涨跌幅从高到低重排，不强制重新请求券商

### Requirement: Bounded list length
深页首次 SHALL 加载不少于行情摘要榜的条数且默认约 30 条；用户可加载更多直至上限 50 条。

#### Scenario: Load more
- **WHEN** 用户在未达上限时点击再加载
- **THEN** 列表条数增加且不超过 50

### Requirement: Degraded and empty states are explicit
当榜单来自备用源或热门兜底时，系统 SHALL 展示中性降级说明；无数据时 SHALL 提供重试，文案不荐股。

#### Scenario: Provider fallback
- **WHEN** 主行情源失败且返回兜底榜
- **THEN** 仍展示可用列表，并可见「榜单来自备用源」类中性提示

### Requirement: Row opens symbol workbench
点击代码/名称/价等主行区域 SHALL 进入对应个股页；自选与提醒操作 SHALL 不导航离开榜页（未登录可唤起登录）。

#### Scenario: Open symbol from row
- **WHEN** 用户点击某行标的代码
- **THEN** 导航至该标的 `/symbol/{assetType}/{symbol}`
