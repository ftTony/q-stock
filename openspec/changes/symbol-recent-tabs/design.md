# Design

## Context

桌面个股顶栏在 [`symbol-workbench-topbar.tsx`](src/components/symbol/page/symbol-workbench-topbar.tsx)：中区 `flex-1` 挂 `MarketCredentialsPrompt inline`，右侧搜索与工具。凭证配置或 dismiss 后 prompt 返回 `null`，中区变空。主壳个股桌面 header 为 `lg:hidden`，改动只碰 workbench topbar。动机见 proposal。

## Goals / Non-Goals

**Goals:**
- 本地 LRU 最近条填满中区空白，并与跑马灯做 50/50 布局
- 零多标的行情 I/O；单标的热路径不变
- 文件保持 &lt;500 行；`qt-*` / `aw-*` 直角密度

**Non-Goals:**
- H5、主壳非个股 header、跨设备同步
- 页签保活图表 / 周期 / 画线
- 页签上实时报价（会逼出推送扇出）

## Decisions

1. **纯本地身份列表，不做行情条**  
   存 `{ symbol, assetType }`；UI 只渲染 ticker。备选（页签涨跌）会复用自选 live quotes → 否决。

2. **`localStorage` + 轻量 store/模块**  
   key 如 `qstock.recentSymbols.v1`，cap 8，模块内零 fetch。备选：仅 sessionStorage → 刷新丢空态，不符「填空白」；服务端同步 → 过重。

3. **共享凭证可见性 hook**  
   从 `MarketCredentialsPrompt` 抽出与 `show` 同逻辑的 hook，topbar 用同一布尔切布局，避免双请求。凭证 status 仍走现有 client fetch，不新增接口。

4. **挂载点仅 workbench topbar**  
   写入在个股桌面路径 mount 时 push。备选：全局 shell 最近条 → 超出本次「只针对 web 个股顶栏」范围。

5. **导航用现有 Link**  
   `/symbol/{assetType}/{symbol}`；不引入多实例 chart。

## Risks / Trade-offs

- [Risk] 用户期待页签上有涨跌 → Mitigation：v1 明确身份-only；自选栏仍承担报价。
- [Risk] prompt 与 hook 可见性短暂不一致 → Mitigation：同一 hook；prompt 消费 hook 而非复制逻辑。
- [Risk] 频繁 push 导致重渲染 → Mitigation：同 identity 提前且引用相等则跳过 notify。

## Migration Plan

无服务端迁移。新 localStorage key；旧数据无。回滚：移除 topbar 组装与写入即可。

## Open Questions

无（产品已选最近访问条；性能边界已确认）。
