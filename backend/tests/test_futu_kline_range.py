from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from app.services.market.futu_kline_range import (
    history_kline_date_bounds,
    parse_kline_row,
)


def test_cn_intraday_end_is_next_local_day() -> None:
    # 2026-12-25 10:00–14:00 Asia/Shanghai
    tz = ZoneInfo("Asia/Shanghai")
    frm = int(datetime(2026, 12, 25, 10, 0, tzinfo=tz).timestamp())
    to = int(datetime(2026, 12, 25, 14, 0, tzinfo=tz).timestamp())
    start, end = history_kline_date_bounds(frm, to, asset_type="cn", ktype=1)
    assert start == "2026-12-25"
    assert end == "2026-12-26"


def test_same_utc_day_still_splits_for_minute() -> None:
    # Bug reproduction: frm/to both map to same UTC YYYY-MM-DD but CN session day.
    frm = 1_798_158_262  # approx CN open window
    to = 1_798_179_862
    start, end = history_kline_date_bounds(frm, to, asset_type="cn", ktype=1)
    assert start != end
    assert end > start


def test_daily_end_inclusive_calendar_day() -> None:
    tz = ZoneInfo("Asia/Shanghai")
    frm = int(datetime(2026, 12, 1, 0, 0, tzinfo=tz).timestamp())
    to = int(datetime(2026, 12, 25, 15, 0, tzinfo=tz).timestamp())
    start, end = history_kline_date_bounds(frm, to, asset_type="cn", ktype=2)
    assert start == "2026-12-01"
    assert end == "2026-12-25"


def test_parse_skips_empty_shell() -> None:
    assert (
        parse_kline_row(
            {"time_key": 1_798_182_000_000, "date": 20261225},
            frm=0,
            to=2_000_000_000,
        )
        is None
    )
    bar = parse_kline_row(
        {
            "time_key": 1_798_162_200_000,
            "open": 74.5,
            "high": 74.6,
            "low": 74.4,
            "close": 74.55,
            "volume": 100,
        },
        frm=0,
        to=2_000_000_000,
    )
    assert bar is not None
    assert bar["close"] == 74.55
