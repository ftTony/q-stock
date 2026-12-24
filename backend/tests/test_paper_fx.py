"""Pure unit tests for teaching FX / repay / equity calendar math."""

from __future__ import annotations

import pytest

from app.core.errors import AppError
from app.services.paper_equity import day_pnl, needs_today_backfill, prev_utc_day
from app.services.paper_fx import (
    TEACHING_FX_SEED,
    compute_fx_amounts,
    compute_fx_borrow_delta,
    compute_repay_usd,
    invert_rate,
    is_usd_hub_pair,
    resolve_teaching_rate_from_rows,
    sum_wallets_in_reporting_usd,
)


def test_is_usd_hub_pair() -> None:
    assert is_usd_hub_pair("USD", "HKD")
    assert is_usd_hub_pair("CNY", "USD")
    assert not is_usd_hub_pair("USD", "USD")
    assert not is_usd_hub_pair("HKD", "CNY")


def test_compute_fx_amounts() -> None:
    assert compute_fx_amounts(1000, 7.8) == {"fromAmount": 1000, "toAmount": 7800.0}
    with pytest.raises(AppError) as ei:
        compute_fx_amounts(0, 7.8)
    assert ei.value.code == "INVALID_FX_AMOUNT"


def test_compute_fx_borrow_delta_margin() -> None:
    assert (
        compute_fx_borrow_delta(
            account_type="margin",
            from_ccy="USD",
            usd_wallet=100,
            from_amount=150,
            buying_power_usd=200,
        )
        == 50
    )
    with pytest.raises(AppError):
        compute_fx_borrow_delta(
            account_type="cash",
            from_ccy="USD",
            usd_wallet=100,
            from_amount=150,
            buying_power_usd=200,
        )


def test_compute_repay_usd() -> None:
    plan = compute_repay_usd(amount=500, usd_wallet=300, borrowed=400)
    assert plan == {"repaid": 300, "borrowedBalance": 100, "usdWallet": 0}


def test_resolve_teaching_rate_seed_and_invert() -> None:
    q = resolve_teaching_rate_from_rows("USD", "HKD", TEACHING_FX_SEED)
    assert q["rate"] == 7.8
    inv = resolve_teaching_rate_from_rows("HKD", "USD", TEACHING_FX_SEED)
    assert abs(inv["rate"] - invert_rate(7.8)) < 1e-12


def test_sum_wallets_reporting_usd() -> None:
    total = sum_wallets_in_reporting_usd(
        [
            {"currency": "USD", "balance": 1000},
            {"currency": "HKD", "balance": 780},
        ],
        {"HKD": 7.8, "CNY": 7.2, "USDT": 1.0},
    )
    assert abs(total - 1100.0) < 1e-9


def test_day_pnl_and_prev() -> None:
    assert prev_utc_day("2026-03-02") == "2026-03-01"
    pnl = day_pnl(
        [
            {"asOfDate": "2026-03-01", "equity": 100},
            {"asOfDate": "2026-03-02", "equity": 110},
        ]
    )
    assert pnl["2026-03-01"] is None
    assert pnl["2026-03-02"] == 10
    assert needs_today_backfill(None, "2026-03-24")
    assert not needs_today_backfill("2026-03-24", "2026-03-24")
