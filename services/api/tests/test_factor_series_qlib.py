"""stdlib qlib-aligned series golden checks."""

from __future__ import annotations

from datetime import datetime, timezone

from app.strategy.factors.series import factor_series

T0 = int(datetime(2020, 1, 1, tzinfo=timezone.utc).timestamp() * 1000)
DAY = 86_400_000


def _bars(n: int = 80) -> list[dict]:
    out = []
    for i in range(n):
        c = 100 + i * 0.5
        out.append(
            {
                "t": T0 + i * DAY,
                "o": c - 0.2,
                "h": c + 1.0,
                "l": c - 1.0,
                "c": c,
                "v": 1000 + i * 10,
            }
        )
    return out


def test_qlib_roc5():
    bars = _bars(30)
    s = factor_series("qlib_roc5", bars, {"lookback": 5})
    assert s[4] is None
    # close_{t-5}/close_t
    assert s[5] is not None
    assert abs(s[5] - (bars[0]["c"] / bars[5]["c"])) < 1e-9


def test_qlib_kmid():
    bars = _bars(5)
    s = factor_series("qlib_kmid", bars, {})
    o, c = bars[2]["o"], bars[2]["c"]
    assert abs(s[2] - (c - o) / o) < 1e-9


def test_qlib_klen_kup_klow():
    bars = [
        {"t": T0, "o": 100.0, "h": 110.0, "l": 90.0, "c": 105.0, "v": 1},
    ]
    assert abs(factor_series("qlib_klen", bars, {})[0] - 0.2) < 1e-9
    assert abs(factor_series("qlib_kup", bars, {})[0] - 0.05) < 1e-9
    assert abs(factor_series("qlib_klow", bars, {})[0] - 0.1) < 1e-9


def test_qlib_std20_and_vol_rel():
    bars = _bars(40)
    std = factor_series("qlib_std20", bars, {"period": 20})
    assert std[18] is None
    assert std[19] is not None and std[19] > 0
    vr = factor_series("vol_rel_5", bars, {"period": 5})
    assert vr[4] is not None


def test_qlib_corr20_and_position():
    bars = _bars(40)
    corr = factor_series("qlib_corr20", bars, {"period": 20})
    assert corr[19] is not None
    assert -1.01 <= corr[19] <= 1.01
    hi = factor_series("pct_from_high_20", bars, {"period": 20})
    lo = factor_series("pct_from_low_20", bars, {"period": 20})
    assert hi[19] is not None and hi[19] <= 0
    assert lo[19] is not None and lo[19] >= 0


def test_rsv_and_bb_width():
    bars = _bars(40)
    rsv = factor_series("rsv_14", bars, {"period": 14})
    assert rsv[13] is not None
    assert 0 <= rsv[13] <= 1
    bb = factor_series("bb_width_20", bars, {"period": 20})
    assert bb[19] is not None and bb[19] > 0
