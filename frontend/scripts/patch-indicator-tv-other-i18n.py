#!/usr/bin/env python3
"""Add i18n for ASI / Chop Zone / LSMA / crosses / HV indicators."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

ZH = {
    "indicatorNameAsi": "振动升降指标",
    "indicatorDescAsi": "用开高低收构建累积摆动路径，对照价格突破是否同步。",
    "indicatorPurposeAsi": "把开高低收合成一条累积摆动线，用于对照价格突破是否同步。",
    "indicatorCalcAsi": "按 Wilder 规则计算每日 SI，再累加得到 ASI；参数 L 为极限常数（默认 3）。",
    "indicatorWhenAsi": "关注是否领先价格穿越前高/前低时；多数时间与价格同步，宜作辅线。",
    "indicatorNameChopZone": "震荡区域",
    "indicatorDescChopZone": "收盘相对 EMA 的 ATR 归一读数（约 −100～100），描述趋势/横盘倾向。",
    "indicatorPurposeChopZone": "用收盘相对 EMA 的伸展（ATR 归一）描述偏趋势还是偏横盘。",
    "indicatorCalcChopZone": "CZ = clamp(100·(Close−EMA)/ (3·ATR), −100, 100)；默认 EMA=34、ATR=14。",
    "indicatorWhenChopZone": "需要粗看波动体制时；读数靠近 0 更偏横盘，远离 0 更偏方向运动。",
    "indicatorNameLsma": "最小二乘移动平均线",
    "indicatorDescLsma": "窗口内线性回归的终点值，滞后通常小于等长 SMA。",
    "indicatorPurposeLsma": "用回归终点刻画近期趋势路径，滞后通常小于等长 SMA。",
    "indicatorCalcLsma": "对最近 N 根收盘做线性回归 y=a+bx，LSMA = a+b·(N−1)。",
    "indicatorWhenLsma": "需要比 SMA 更贴折点的均线时；短周期仍会抖动。",
    "indicatorNameMaCross": "MA 交叉",
    "indicatorDescMaCross": "叠加两条 SMA，便于观察快慢均线相对位置。",
    "indicatorPurposeMaCross": "同屏对照两条 SMA 的相对位置与交叉。",
    "indicatorCalcMaCross": "分别计算两条 SMA（默认 10/20）并画在主图。",
    "indicatorWhenMaCross": "趋势段看快慢均线排列；横盘交叉频繁时宜降权。",
    "indicatorNameEmaCross": "EMA 交叉",
    "indicatorDescEmaCross": "叠加两条 EMA，便于观察快慢指数均线相对位置。",
    "indicatorPurposeEmaCross": "同屏对照两条 EMA 的相对位置与交叉。",
    "indicatorCalcEmaCross": "分别计算两条 EMA（默认 12/26）并画在主图。",
    "indicatorWhenEmaCross": "需要比 SMA 交叉更敏感时；噪音市交叉会增多。",
    "indicatorNameMaEmaCross": "MA 与 EMA 交叉",
    "indicatorDescMaEmaCross": "叠加一条 SMA 与一条 EMA，对照不同平滑方式。",
    "indicatorPurposeMaEmaCross": "对照等权均线与指数均线的相对位置。",
    "indicatorCalcMaEmaCross": "计算 SMA(N1) 与 EMA(N2)（默认 10/20）并画在主图。",
    "indicatorWhenMaEmaCross": "想同时看两种平滑路径时；勿当作独立买卖开关。",
    "indicatorNameHvC2c": "收盘价波动率",
    "indicatorDescHvC2c": "对数收益标准差年化百分比，描述收盘价波动尺度。",
    "indicatorPurposeHvC2c": "用收盘对数收益的年化标准差描述波动尺度。",
    "indicatorCalcHvC2c": "r=ln(C/C_prev)；HV = stdev(r,N)·√252·100（默认 N=20）。",
    "indicatorWhenHvC2c": "需要价格单位无关的波动尺度时；非方向指标。",
    "indicatorNameHvOhlc": "O-H-L-C 波动率",
    "indicatorDescHvOhlc": "Garman–Klass 用开高低收估计的年化波动百分比。",
    "indicatorPurposeHvOhlc": "用开高低收信息估计波动，通常比纯收盘序列更稳。",
    "indicatorCalcHvOhlc": "逐根 GK=½(ln H/L)²−(2ln2−1)(ln C/O)²；再对窗口取均方根并·√252·100。",
    "indicatorWhenHvOhlc": "希望波动估计利用全日振幅时；缺口日与收盘波动率对照阅读。",
}

EN = {
    "indicatorNameAsi": "Accumulation Swing Index",
    "indicatorDescAsi": "Cumulative swing path from OHLC to cross-check breakouts vs price.",
    "indicatorPurposeAsi": "Build a cumulative swing line from OHLC to compare with price breaks.",
    "indicatorCalcAsi": "Wilder SI each bar, then accumulate to ASI; L is the limit constant (default 3).",
    "indicatorWhenAsi": "When checking whether ASI leads a prior high/low break; often tracks price—use as a secondary line.",
    "indicatorNameChopZone": "Chop Zone",
    "indicatorDescChopZone": "ATR-scaled close vs EMA reading (~−100…100) for trend vs chop tendency.",
    "indicatorPurposeChopZone": "Describe trend vs sideways tendency via close stretch vs EMA.",
    "indicatorCalcChopZone": "CZ = clamp(100·(Close−EMA)/(3·ATR), −100, 100); defaults EMA=34, ATR=14.",
    "indicatorWhenChopZone": "Coarse regime read; near 0 leans choppy, away from 0 leans directional.",
    "indicatorNameLsma": "Least Squares Moving Average",
    "indicatorDescLsma": "Endpoint of a linear regression over the window; often less lag than SMA.",
    "indicatorPurposeLsma": "Regression endpoint as a trend path, usually less lag than equal-length SMA.",
    "indicatorCalcLsma": "Fit y=a+bx on last N closes; LSMA = a+b·(N−1).",
    "indicatorWhenLsma": "Want an average that hugs turns more than SMA; short lengths still jitter.",
    "indicatorNameMaCross": "MA Cross",
    "indicatorDescMaCross": "Two SMAs on the main pane to compare fast/slow position.",
    "indicatorPurposeMaCross": "Compare two SMAs and their relative position on one pane.",
    "indicatorCalcMaCross": "Plot SMA(N1) and SMA(N2) (defaults 10/20) on the main chart.",
    "indicatorWhenMaCross": "Trend stretches for stack/cross context; de-weight in choppy ranges.",
    "indicatorNameEmaCross": "EMA Cross",
    "indicatorDescEmaCross": "Two EMAs on the main pane to compare fast/slow position.",
    "indicatorPurposeEmaCross": "Compare two EMAs and their relative position on one pane.",
    "indicatorCalcEmaCross": "Plot EMA(N1) and EMA(N2) (defaults 12/26) on the main chart.",
    "indicatorWhenEmaCross": "More responsive than SMA crosses; noisier in ranges.",
    "indicatorNameMaEmaCross": "MA / EMA Cross",
    "indicatorDescMaEmaCross": "One SMA and one EMA to compare smoothing styles.",
    "indicatorPurposeMaEmaCross": "Compare simple vs exponential averages side by side.",
    "indicatorCalcMaEmaCross": "Plot SMA(N1) and EMA(N2) (defaults 10/20) on the main chart.",
    "indicatorWhenMaEmaCross": "When you want both smoothers visible; not a standalone switch.",
    "indicatorNameHvC2c": "Volatility Close-to-Close",
    "indicatorDescHvC2c": "Annualized % stdev of log returns — close-only volatility scale.",
    "indicatorPurposeHvC2c": "Describe volatility from close-to-close log returns.",
    "indicatorCalcHvC2c": "r=ln(C/C_prev); HV = stdev(r,N)·√252·100 (default N=20).",
    "indicatorWhenHvC2c": "Need a unit-free volatility scale; not directional.",
    "indicatorNameHvOhlc": "Volatility OHLC",
    "indicatorDescHvOhlc": "Garman–Klass annualized % volatility from open/high/low/close.",
    "indicatorPurposeHvOhlc": "Estimate volatility using full OHLC; often steadier than close-only.",
    "indicatorCalcHvOhlc": "Per bar GK=½(ln H/L)²−(2ln2−1)(ln C/O)²; RMS over N, then ·√252·100.",
    "indicatorWhenHvOhlc": "Want range-aware vol; compare with close-to-close around gaps.",
}

TW_MAP = [
    ("振动", "振動"),
    ("升降", "升降"),
    ("指标", "指標"),
    ("震荡", "震盪"),
    ("区域", "區域"),
    ("最小二乘", "最小二乘"),
    ("移动平均", "移動平均"),
    ("交叉", "交叉"),
    ("收盘价", "收盤價"),
    ("波动率", "波動率"),
    ("对照", "對照"),
    ("突破", "突破"),
    ("累积", "累計"),
    ("摆动", "擺動"),
    ("描述", "描述"),
    ("趋势", "趨勢"),
    ("横盘", "橫盤"),
    ("归一", "歸一"),
    ("读数", "讀數"),
    ("回归", "回歸"),
    ("终点", "終點"),
    ("滞后", "滯後"),
    ("默认", "預設"),
    ("参数", "參數"),
    ("计算", "計算"),
    ("窗口", "窗口"),
    ("年化", "年化"),
    ("标准差", "標準差"),
    ("估计", "估計"),
    ("利用", "利用"),
    ("全日", "全日"),
    ("振幅", "振幅"),
    ("缺口", "缺口"),
    ("阅读", "閱讀"),
    ("辅线", "輔線"),
    ("体制", "體制"),
    ("粗看", "粗看"),
    ("抖动", "抖動"),
    ("排列", "排列"),
    ("降权", "降權"),
    ("敏感", "敏感"),
    ("噪音", "雜訊"),
    ("平滑", "平滑"),
    ("独立", "獨立"),
    ("买卖", "買賣"),
    ("开关", "開關"),
    ("无关", "無關"),
    ("尺度", "尺度"),
    ("方向", "方向"),
]


def to_tw(s: str) -> str:
    out = s
    for a, b in TW_MAP:
        out = out.replace(a, b)
    return out


def patch(path: Path, blob: dict[str, str]) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    sym = data["symbol"]
    for k in list(blob):
        sym[k] = blob[k]
    # ensure purpose/calc/when follow name/desc clustering: leave as flat insert
    data["symbol"] = sym
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(path.name, len(blob))


def main() -> None:
    tw = {k: to_tw(v) for k, v in ZH.items()}
    patch(ROOT / "messages" / "zh-CN.json", ZH)
    patch(ROOT / "messages" / "zh-TW.json", tw)
    patch(ROOT / "messages" / "en.json", EN)
    for loc in ["de", "es", "fr", "ja", "ko", "ms", "th"]:
        patch(ROOT / "messages" / f"{loc}.json", EN)


if __name__ == "__main__":
    main()
