# strategy-replay-shadow Delta

## Modified Requirements

### Requirement: Empty and failure soft paths
当区间内无带该策略标签的已成交模拟单时，系统 SHALL 显示空态说明，并提供「预填模拟草稿」（草稿须带当前 `strategyId`）与前往个股下单的下一步；空态文案 SHALL 提示在模拟下单时挂**本策略**标签以便对照。查询失败时 SHALL 显示可重试的错误说明，SHALL NOT 用空列表假装「零偏差」。

#### Scenario: No tagged fills in range
- **WHEN** 对照查询成功但样本数为 0
- **THEN** 显示空态与下一步 CTA（预填草稿 / 去个股），文案提及挂本策略标签，不显示「完美执行」类文案

#### Scenario: Prefill from shadow empty state
- **WHEN** 用户从对照空态触发预填模拟草稿且抽屉有 `strategyId`
- **THEN** 草稿包含该 `strategyId`

#### Scenario: Fill query fails
- **WHEN** 模拟成交查询失败
- **THEN** 对照区显示错误提示且可再次尝试加载
