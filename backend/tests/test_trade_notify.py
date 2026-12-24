from decimal import Decimal

from app.services.trade_notify import TRADE_NOTIFY_LIST_CAP, trade_notify_create_data


def test_trade_notify_create_data_nulls_optional():
    data = trade_notify_create_data(
        user_id="u1",
        order_id="o1",
        kind="placed",
        symbol="AAPL",
        asset_type="stock",
        side="buy",
        qty=10,
    )
    assert data["userId"] == "u1"
    assert data["orderId"] == "o1"
    assert data["kind"] == "placed"
    assert data["qty"] == Decimal("10")
    assert data["price"] is None
    assert data["rejectReason"] is None


def test_trade_notify_create_data_keeps_price():
    data = trade_notify_create_data(
        user_id="u1",
        order_id="o1",
        kind="filled",
        symbol="AAPL",
        asset_type="stock",
        side="buy",
        qty=1.5,
        price=100.25,
    )
    assert data["price"] == Decimal("100.25")
    assert data["qty"] == Decimal("1.5")


def test_list_cap_small_host():
    assert TRADE_NOTIFY_LIST_CAP == 20
