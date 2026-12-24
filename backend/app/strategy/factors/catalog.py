"""Fixed educational factor catalog (no user scripts).

qlib_* entries reimplement published Alpha158-style OHLCV window formulas;
see NOTICE in this package.
"""

from __future__ import annotations

from typing import Any

# Default starter set shown checked in the mining console.
DEFAULT_SELECTED_IDS: frozenset[str] = frozenset(
    {
        "mom_5",
        "mom_20",
        "ma_dev_20",
        "ma_dev_60",
        "rsi_14",
        "atr_pct_14",
    }
)

FACTOR_CATALOG: list[dict[str, Any]] = [
    # —— momentum ——
    {"id": "mom_5", "group": "momentum", "name": "5D momentum", "params": {"lookback": 5}},
    {"id": "mom_10", "group": "momentum", "name": "10D momentum", "params": {"lookback": 10}},
    {"id": "mom_20", "group": "momentum", "name": "20D momentum", "params": {"lookback": 20}},
    {"id": "mom_60", "group": "momentum", "name": "60D momentum", "params": {"lookback": 60}},
    {"id": "qlib_roc5", "group": "momentum", "name": "ROC5 (qlib)", "params": {"lookback": 5}},
    {"id": "qlib_roc10", "group": "momentum", "name": "ROC10 (qlib)", "params": {"lookback": 10}},
    {"id": "qlib_roc20", "group": "momentum", "name": "ROC20 (qlib)", "params": {"lookback": 20}},
    {"id": "qlib_roc60", "group": "momentum", "name": "ROC60 (qlib)", "params": {"lookback": 60}},
    # —— ma ——
    {"id": "ma_dev_5", "group": "ma", "name": "Close vs MA5", "params": {"period": 5}},
    {"id": "ma_dev_10", "group": "ma", "name": "Close vs MA10", "params": {"period": 10}},
    {"id": "ma_dev_20", "group": "ma", "name": "Close vs MA20", "params": {"period": 20}},
    {"id": "ma_dev_60", "group": "ma", "name": "Close vs MA60", "params": {"period": 60}},
    # —— candle ——
    {"id": "qlib_kmid", "group": "candle", "name": "KMID", "params": {}},
    {"id": "qlib_klen", "group": "candle", "name": "KLEN", "params": {}},
    {"id": "qlib_kup", "group": "candle", "name": "KUP", "params": {}},
    {"id": "qlib_klow", "group": "candle", "name": "KLOW", "params": {}},
    {"id": "qlib_ksft", "group": "candle", "name": "KSFT", "params": {}},
    # —— volatility / oscillators ——
    {"id": "rsi_14", "group": "volatility", "name": "RSI(14)", "params": {"period": 14}},
    {"id": "atr_pct_14", "group": "volatility", "name": "ATR% (14)", "params": {"period": 14}},
    {"id": "qlib_std5", "group": "volatility", "name": "STD5 / close", "params": {"period": 5}},
    {"id": "qlib_std20", "group": "volatility", "name": "STD20 / close", "params": {"period": 20}},
    {"id": "rsv_14", "group": "volatility", "name": "RSV(14)", "params": {"period": 14}},
    {"id": "bb_width_20", "group": "volatility", "name": "BB width (20)", "params": {"period": 20}},
    # —— volume ——
    {"id": "vol_rel_5", "group": "volume", "name": "Vol vs MA5", "params": {"period": 5}},
    {"id": "vol_rel_20", "group": "volume", "name": "Vol vs MA20", "params": {"period": 20}},
    {"id": "qlib_corr20", "group": "volume", "name": "Corr(close, log vol) 20", "params": {"period": 20}},
    # —— position ——
    {"id": "pct_from_high_20", "group": "position", "name": "% from 20D high", "params": {"period": 20}},
    {"id": "pct_from_high_60", "group": "position", "name": "% from 60D high", "params": {"period": 60}},
    {"id": "pct_from_low_20", "group": "position", "name": "% from 20D low", "params": {"period": 20}},
    {"id": "pct_from_low_60", "group": "position", "name": "% from 60D low", "params": {"period": 60}},
]


def _enrich(entry: dict[str, Any]) -> dict[str, Any]:
    out = dict(entry)
    out["defaultSelected"] = entry["id"] in DEFAULT_SELECTED_IDS
    return out


def list_catalog() -> list[dict[str, Any]]:
    return [_enrich(f) for f in FACTOR_CATALOG]


def catalog_by_id() -> dict[str, dict[str, Any]]:
    return {f["id"]: _enrich(f) for f in FACTOR_CATALOG}


def default_selected_ids() -> list[str]:
    return [f["id"] for f in FACTOR_CATALOG if f["id"] in DEFAULT_SELECTED_IDS]
