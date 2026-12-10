#!/usr/bin/env python3
"""Insert indicatorLibraryWhen + indicatorWhen* into symbol locale messages."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

WHEN_ZH: dict[str, str] = {
    "Ma": "趋势段对照价格与均线位置、均线排列；横盘震荡时交叉频繁，宜降权。",
    "Ema": "需要更快贴近近价时对照；噪音大的震荡行情里容易贴得过紧。",
    "Sma": "中期位置对照、多周期叠图时用；对突发跳空反应偏慢。",
    "Sar": "有方向段落里看点列相对价格的侧别；来回扫损式震荡里噪音大。",
    "Dma": "观察短长期均线差的收敛/发散；差值贴近零轴附近时信息弱。",
    "Trix": "过滤噪音后看变化率拐折；极短周期噪音仍会穿透三重平滑。",
    "Dmi": "判断趋势是否清晰、上下行力度谁大；ADX 低时方向信息弱。",
    "Bbi": "想用一条综合中线代替多条均线时；仍属位置参考，非进出信号。",
    "Avp": "主图需要平滑均价路径时；与成交加权成本（如 VWAP）含义不同。",
    "Wma": "希望近期价格权重更大时；权重设定改变滞后与平滑程度。",
    "Hma": "既要平滑又想少滞后时；极端毛刺日仍可能甩线。",
    "Dema": "EMA 滞后偏重、想更快跟价时；仍是描述性均线。",
    "Tema": "需要更低滞后均线对照时；参数过短会放大噪音。",
    "Supertrend": "波动带跟随趋势、收盘换侧时阅读；窄幅震荡易频繁换侧。",
    "Ichimoku": "需要多线+云层上下文时；信息密度高，适合慢节奏复盘。",
    "Envelope": "看价格相对均线通道的伸展；百分比通道在剧烈波动时需重估。",
    "Rma": "偏慢、稳的位置对照；不适合追逐极短线拐折。",
    "Zlema": "想减少均线滞后贴近转折时；转折密集段仍会抖动。",
    "Vidya": "波动时快、平静时慢的自适应均线场景；参数敏感。",
    "Trama": "希望平滑强度随涨跌规律变化时；与固定周期均线对照阅读。",
    "PredRange": "多层 ATR 通道看波动带宽位置；趋势加速时外轨易被快速刺穿。",
    "Chandelier": "从极值回退 ATR 的跟踪线对照；震荡市易被来回扫到。",
    "CkStop": "需要更稳的 ATR 跟踪线时；反应慢于单级止损轨。",
    "Alligator": "看三线开合与价格相对位置；三线缠绕时趋势信息弱。",
    "StdErr": "量化窗口内相对均值的误差尺度；样本短时读数不稳。",
    "Seb": "回归通道对照伸展；趋势转折后拟合线需重新适应。",
    "VolIndex": "概括一段窗口波动强度；不单独指示方向。",
    "Rci": "价格排序与时间排序相关时阅读；短窗口抖动大。",
    "TypPrice": "把单根 K 压成一点做参照；需与完整 OHLC 一并看。",
    "Majority": "粗看窗口内阳线占比节奏；不替代结构分析。",
    "MaMulti": "短中长均线相对位置对照；线多时先固定常用周期。",
    "Gmma": "短组长组 EMA 开合与间距；组内缠绕时趋势未明。",
    "Ac": "看 AO 加速度变化；应与 AO/价格结构同屏对照。",
    "NetVol": "累计量能方向路径；复权/停牌缺口会扭曲路径。",
    "VolZt": "去掉趋势后看残差波动；解释需结合原趋势背景。",
    "Tii": "描述相对慢均线的倾斜强度；极端区可持续，勿当翻转开关。",
    "Rsi": "有方向运动时看动能伸展；钝化或长期单边时区间意义下降。",
    "Macd": "动能收敛发散与柱状起伏对照；横盘零轴附近交叉噪音多。",
    "Kdj": "收盘在近期高低区间中的相对位置；窄幅震荡易顶底钝化。",
    "Cci": "典型价相对统计均值的偏离；强趋势中可长期处极端区。",
    "Wr": "收盘在近期高低尺上的位置；与 KDJ 类指标信息重叠时择一即可。",
    "Roc": "看相对 N 日前的涨跌幅动量；基期选择改变读数尺度。",
    "Mtm": "看绝对价差动量；跨品种比较宜改用百分比类指标。",
    "Bias": "价格相对均线偏离过大/回归时对照；均线周期要先定。",
    "Psy": "粗看上涨日占比节奏；样本短时随机性大。",
    "Ao": "中期中位价动量；适合与加速度类指标同看。",
    "StochRsi": "RSI 自身伸展映射到 0–100；RSI 已钝化时仍可能来回扫。",
    "Uo": "多周期买压综合读数；单一周期极值时需拆开核对。",
    "Ppo": "跨价格比较动量百分比尺度；与 MACD 同族，择一为主。",
    "Aroon": "窗口内新高/新低距今多久；横盘时上下线接近。",
    "Adx": "只问趋势强不强；需另配方向类指标阅读。",
    "Boll": "波动带宽扩张/收缩与价格触轨；带宽极窄后常伴随波动变化。",
    "Atr": "需要价格单位的波动尺度时（止损距离、通道宽度）；非方向指标。",
    "Brar": "波幅相对前值的情绪类读数；解释宜克制，作辅证。",
    "Keltner": "EMA+ATR 走廊对照；与布林同看时关注带宽差异。",
    "Donchian": "区间突破/回归的高低通道位置；盘整末端噪音增多。",
    "BollPctB": "量化收盘在布林带内相对位置；带宽突变时尺度需重估。",
    "BollWidth": "专注波动扩张与收缩；不回答涨跌方向。",
    "Cr": "典型波幅相对前中枢的能量震荡；宜作辅线。",
    "Vol": "任何价量对照场景；默认开启，与主图同步阅读。",
    "Obv": "价涨量增/价跌量缩的累计压力路径；跳空日需留意断层。",
    "Vr": "涨跌时段量能对比；单边缩量趋势中读数会偏置。",
    "Emv": "价格推进是否轻松；低量日读数放大，需过滤。",
    "Vwap": "会话/日内成本中枢对照；跨日连续 VWAP 含义不同。",
    "Mfi": "带量的 0–100 资金流尺度；与 RSI 同屏时注意信息重叠。",
    "Adl": "收盘在当日高低位置驱动的量能累计；适合与价格背离粗对照。",
    "Cmf": "窗口内平均资金流向；窗口过短抖动大。",
    "ForceIndex": "带量推动力度；需与价格结构同看，避免孤立读柱。",
    "ChaikinOsc": "ADL 动量变化；适合与 ADL 本体对照。",
    "Pvt": "按涨跌幅比例累计量；复权方式影响路径连续性。",
    "Pvo": "成交量版 MACD 节奏；量能骤变日柱体会跳。",
    "VolOsc": "短长期量能 EMA 差；只描述量节奏，不指方向。",
    "Nvi": "量缩时段价格变化；放量趋势日更新少，信息偏侧写。",
    "Vfi": "典型价变动加权量能流；波动估值参数敏感。",
    "Kvo": "较长周期资金流震荡；适合慢复盘，不适合超短噪声市。",
}

WHEN_EN: dict[str, str] = {
    "Ma": "Use in trending stretches to compare price vs averages and MA stack; de-weight in choppy ranges with frequent crosses.",
    "Ema": "When you want a mean that tracks recent closes more closely; can hug noise in ranges.",
    "Sma": "Mid-horizon level reference and multi-MA overlays; slower on gaps.",
    "Sar": "Directional legs to see which side the dots sit on; noisy in whippy ranges.",
    "Dma": "Watch short–long MA spread converging/diverging; weak near a flat zero line.",
    "Trix": "Rate-of-change after heavy smoothing; very short params still let noise through.",
    "Dmi": "Clarity of trend and +DI/−DI balance; low ADX means weak directional context.",
    "Bbi": "One blended midline instead of many MAs; still positional, not an entry switch.",
    "Avp": "Smooth average-price path on the main pane; not the same as volume-weighted cost.",
    "Wma": "When nearer closes should weigh more; weights change lag vs smoothness.",
    "Hma": "Want smoothing with less lag; spikes can still whip the line.",
    "Dema": "EMA feels too slow; still a descriptive average.",
    "Tema": "Even lower-lag average overlays; short lengths amplify noise.",
    "Supertrend": "ATR trail that flips on close; flips often in tight ranges.",
    "Ichimoku": "Multi-line + cloud context; dense—better for slower review.",
    "Envelope": "Percent bands around a mean; reassess % width after volatility shocks.",
    "Rma": "Slower, steadier level reference; not for chasing tiny turns.",
    "Zlema": "Reduce average lag into turns; still jitters in turn-dense stretches.",
    "Vidya": "Adaptive speed: faster when active, slower when quiet; param-sensitive.",
    "Trama": "Smoothing that adapts to up/down regularity; compare with fixed MAs.",
    "PredRange": "Multi ATR channels for bandwidth location; outer rails pierce fast in accelerations.",
    "Chandelier": "ATR pullback from extremes as a trail; choppy markets whip it.",
    "CkStop": "More stable ATR trail; slower than a single-stage stop rail.",
    "Alligator": "Jaw/teeth/lips open-close vs price; intertwined lines = weak trend read.",
    "StdErr": "Sampling-error scale vs the mean; unstable on short windows.",
    "Seb": "Regression channel stretch; fit line re-adapts after regime shifts.",
    "VolIndex": "Summarize window volatility strength; not directional alone.",
    "Rci": "Rank correlation of price vs time; short windows jitter.",
    "TypPrice": "Compress a bar to (H+L+C)/3; still read full OHLC.",
    "Majority": "Coarse up-bar share in a window; not a structure substitute.",
    "MaMulti": "Short/mid/long SMA stack; fix a few periods before adding more lines.",
    "Gmma": "Short vs long EMA groups opening/spacing; tangled groups = unclear trend.",
    "Ac": "AO acceleration changes; keep AO/price structure on screen.",
    "NetVol": "Signed cumulative volume path; gaps/halts can kink the path.",
    "VolZt": "Volatility after de-trending; interpret with the removed trend context.",
    "Tii": "Tilt vs a slow mean; extremes can persist—don't treat as a flip switch.",
    "Rsi": "Momentum stretch in directional moves; less useful when pinned/long trends.",
    "Macd": "Momentum converge/diverge and histogram; noisy crosses near flat zero.",
    "Kdj": "Close inside recent high–low range; whipsaws in tight ranges.",
    "Cci": "Typical-price deviation from its mean; can stay extreme in strong trends.",
    "Wr": "Close on a 0…−100 high–low ruler; overlaps KDJ-family—pick one primary.",
    "Roc": "Percent momentum vs N bars ago; base length changes the scale.",
    "Mtm": "Absolute price momentum; prefer %-based tools across symbols.",
    "Bias": "Percent stretch from a chosen MA; set the MA length first.",
    "Psy": "Coarse share of up days; short samples are noisy.",
    "Ao": "Mid-horizon median-price momentum; pair with acceleration reads.",
    "StochRsi": "Map RSI stretch onto 0–100; can whip when RSI is pinned.",
    "Uo": "Multi-period buying pressure blend; check components on extremes.",
    "Ppo": "MACD-like % momentum across price levels; pick one of PPO/MACD as primary.",
    "Aroon": "How recently window highs/lows printed; both lines meet in ranges.",
    "Adx": "Trend strength only; pair with a direction context.",
    "Boll": "Bandwidth expand/contract and touches; squeezes often precede vol shifts.",
    "Atr": "Price-unit volatility for distance/width; not directional.",
    "Brar": "Range-vs-prior sentiment-style read; use as soft context only.",
    "Keltner": "EMA+ATR corridor; compare width behavior with Bollinger.",
    "Donchian": "Channel highs/lows for range location; noisier near range ends.",
    "BollPctB": "Where close sits inside Bollinger; rescale after width shocks.",
    "BollWidth": "Expansion/contraction of volatility only; no direction.",
    "Cr": "Energy-style oscillator vs a prior pivot; secondary line.",
    "Vol": "Any price–volume reading; on by default with the main chart.",
    "Obv": "Cumulative signed volume pressure; watch gaps for path breaks.",
    "Vr": "Up vs down volume preference; biased in one-way thin trends.",
    "Emv": "How easily price advances; quiet bars inflate readings—filter them.",
    "Vwap": "Session/intraday cost pivot; continuous multi-day VWAP means something else.",
    "Mfi": "Volume-aware 0–100 flow scale; overlaps RSI—don't double-count.",
    "Adl": "Volume accumulated by close-in-range; coarse divergence vs price.",
    "Cmf": "Average money flow in a window; short windows jitter.",
    "ForceIndex": "Volume-scaled push; always with price structure, not alone.",
    "ChaikinOsc": "ADL momentum; keep ADL itself visible.",
    "Pvt": "Volume accumulated by % change; corporate actions affect continuity.",
    "Pvo": "Volume MACD-style rhythm; jumps on volume shocks.",
    "VolOsc": "Short vs long volume EMA gap; volume tempo only.",
    "Nvi": "Price changes on quieter volume days; sparse updates in heavy-volume trends.",
    "Vfi": "Volume signed by typical-price move vs volatility; param-sensitive.",
    "Kvo": "Longer-horizon volume-force oscillator; better for slow review than noise days.",
}

_TW_REPLACE = [
    ("适用", "適用"),
    ("对照", "對照"),
    ("噪音", "雜訊"),
    ("噪声", "雜訊"),
    ("阅读", "閱讀"),
    ("样本", "樣本"),
    ("累计", "累計"),
    ("波动", "波動"),
    ("观察", "觀察"),
    ("权重", "權重"),
    ("滞后", "滯後"),
    ("收敛", "收斂"),
    ("发散", "發散"),
    ("综合", "綜合"),
    ("适应", "適應"),
    ("扩张", "擴張"),
    ("收缩", "收縮"),
    ("节奏", "節奏"),
    ("结构", "結構"),
    ("复盘", "復盤"),
    ("会话", "會話"),
    ("默认", "預設"),
    ("开启", "開啟"),
    ("辅证", "輔證"),
    ("辅线", "輔線"),
    ("单独", "單獨"),
    ("信息", "資訊"),
    ("频繁", "頻繁"),
    ("突发", "突發"),
    ("来回", "來回"),
    ("扫损", "掃損"),
    ("贴近", "貼近"),
    ("贴得", "貼得"),
    ("穿透", "穿透"),
    ("信号", "訊號"),
    ("加权", "加權"),
    ("含义", "含義"),
    ("改变", "改變"),
    ("甩线", "甩線"),
    ("参数", "參數"),
    ("换侧", "換側"),
    ("窄幅", "窄幅"),
    ("密度", "密度"),
    ("重估", "重估"),
    ("剧烈", "劇烈"),
    ("极短", "極短"),
    ("转折", "轉折"),
    ("抖动", "抖動"),
    ("活跃", "活躍"),
    ("平静", "平靜"),
    ("规律", "規律"),
    ("周期", "週期"),
    ("多层", "多層"),
    ("带宽", "帶寬"),
    ("外轨", "外軌"),
    ("刺穿", "刺穿"),
    ("极值", "極值"),
    ("回退", "回退"),
    ("跟踪", "跟蹤"),
    ("震荡", "震盪"),
    ("开合", "開合"),
    ("缠绕", "纏繞"),
    ("误差", "誤差"),
    ("拟合", "擬合"),
    ("相关", "相關"),
    ("映射", "映射"),
    ("压缩", "壓縮"),
    ("参照", "參照"),
    ("一并", "一併"),
    ("占比", "佔比"),
    ("叠图", "疊圖"),
    ("间距", "間距"),
    ("复权", "復權"),
    ("残差", "殘差"),
    ("解释", "解釋"),
    ("倾斜", "傾斜"),
    ("强度", "強度"),
    ("极端", "極端"),
    ("翻转", "翻轉"),
    ("动能", "動能"),
    ("伸展", "伸展"),
    ("钝化", "鈍化"),
    ("单边", "單邊"),
    ("区间", "區間"),
    ("意义", "意義"),
    ("柱状", "柱狀"),
    ("零轴", "零軸"),
    ("顶底", "頂底"),
    ("统计", "統計"),
    ("偏离", "偏離"),
    ("重叠", "重疊"),
    ("择一", "擇一"),
    ("基期", "基期"),
    ("选择", "選擇"),
    ("绝对", "絕對"),
    ("价差", "價差"),
    ("跨品种", "跨品種"),
    ("比较", "比較"),
    ("随机", "隨機"),
    ("中位价", "中位價"),
    ("加速度", "加速度"),
    ("买压", "買壓"),
    ("读数", "讀數"),
    ("拆开", "拆開"),
    ("核对", "核對"),
    ("便于", "便於"),
    ("同族", "同族"),
    ("为主", "為主"),
    ("另配", "另配"),
    ("方向类", "方向類"),
    ("触轨", "觸軌"),
    ("伴随", "伴隨"),
    ("止损", "止損"),
    ("距离", "距離"),
    ("情绪", "情緒"),
    ("克制", "克制"),
    ("走廊", "走廊"),
    ("关注", "關注"),
    ("差异", "差異"),
    ("突破", "突破"),
    ("盘整", "盤整"),
    ("末端", "末端"),
    ("增多", "增多"),
    ("突变", "突變"),
    ("专注", "專注"),
    ("涨跌", "漲跌"),
    ("中枢", "中樞"),
    ("能量", "能量"),
    ("价量", "價量"),
    ("同步", "同步"),
    ("断层", "斷層"),
    ("留意", "留意"),
    ("对比", "對比"),
    ("偏置", "偏置"),
    ("推进", "推進"),
    ("轻松", "輕鬆"),
    ("过滤", "過濾"),
    ("日内", "日內"),
    ("连续", "連續"),
    ("资金流", "資金流"),
    ("驱动", "驅動"),
    ("背离", "背離"),
    ("流向", "流向"),
    ("过短", "過短"),
    ("推动", "推動"),
    ("力度", "力度"),
    ("孤立", "孤立"),
    ("读柱", "讀柱"),
    ("本体", "本體"),
    ("比例", "比例"),
    ("影响", "影響"),
    ("连续性", "連續性"),
    ("骤变", "驟變"),
    ("量缩", "量縮"),
    ("放量", "放量"),
    ("估值", "估值"),
    ("超短", "超短"),
    ("横盘", "橫盤"),
    ("趋势", "趨勢"),
    ("均值", "均值"),
    ("反应", "反應"),
    ("稳", "穩"),
]


def to_tw(s: str) -> str:
    out = s
    for a, b in _TW_REPLACE:
        out = out.replace(a, b)
    return out


WHEN_TW = {k: to_tw(v) for k, v in WHEN_ZH.items()}


def patch(path: Path, label: str, when: dict[str, str]) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    sym: dict[str, object] = data["symbol"]

    for k in list(sym):
        if k == "indicatorLibraryWhen" or k.startswith("indicatorWhen"):
            del sym[k]

    new_sym: dict[str, object] = {}
    for k, v in sym.items():
        new_sym[k] = v
        if k == "indicatorLibraryCalc":
            new_sym["indicatorLibraryWhen"] = label
        if k.startswith("indicatorCalc") and k != "indicatorLibraryCalc":
            suffix = k[len("indicatorCalc") :]
            if suffix in when:
                new_sym[f"indicatorWhen{suffix}"] = when[suffix]

    for suffix, text in when.items():
        key = f"indicatorWhen{suffix}"
        if key not in new_sym:
            # after purpose if present
            rebuilt: dict[str, object] = {}
            placed = False
            for kk, vv in new_sym.items():
                rebuilt[kk] = vv
                if kk == f"indicatorPurpose{suffix}" and not placed:
                    rebuilt[key] = text
                    placed = True
            if not placed:
                rebuilt[key] = text
            new_sym = rebuilt

    data["symbol"] = new_sym
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    n = sum(1 for k in new_sym if k.startswith("indicatorWhen"))
    print(f"{path.name}: indicatorWhen* = {n}")


def main() -> None:
    assert set(WHEN_ZH) == set(WHEN_EN), "ZH/EN when keys mismatch"
    patch(ROOT / "messages" / "zh-CN.json", "适用场景", WHEN_ZH)
    patch(ROOT / "messages" / "en.json", "When to use", WHEN_EN)
    patch(ROOT / "messages" / "zh-TW.json", "適用場景", WHEN_TW)


if __name__ == "__main__":
    main()
