# Proposal

## Why

学习型投研需要可复盘的区间标注：斐波那契通道补齐「倾斜通道 + 比例」，公允价值缺口（FVG）补齐价格行为教学里最常用的缺口区标注。二者均落在现有 overlay 体系内，不引入波浪/谐波。

## What Changes

- **斐波那契通道 (`fibChannel`)**：三点定基边与宽度，在两侧平行边之间绘制 fib 比例平行线 + 软填充；进入斐波那契工具组。
- **公允价值缺口 (`fairValueGap`)**：两点矩形区 + 软填充与中性「FVG」标签；进入测量/区间工具组（复盘标注，非自动识别）。
- 图标、i18n、懒注册与单测。

非目标：订单块、江恩、艾略特、谐波、自动扫描 FVG、螺旋/圆 fib。

## Capabilities

### New Capabilities

- `chart-fib-channel`: 斐波那契通道画线
- `chart-fair-value-gap`: 手动 FVG 区间标注

### Modified Capabilities

- （无）

## Impact

- 前端：`chart-drawing-live` / groups / icons / overlay-ensure、新 figure 模块、messages
- 小机：按需 register，无服务端负载
