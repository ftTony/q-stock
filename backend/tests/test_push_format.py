"""Close-push body formatting parity checks."""

from app.services.push_format import close_push_title, format_close_push_body


def test_format_close_push_body_basic() -> None:
    body = format_close_push_body(
        [
            {"symbol": "AAPL", "price": 190.12, "percentChange": 1.25},
            {"symbol": "MSFT", "price": 400.5, "percentChange": -0.5},
        ]
    )
    assert "AAPL 190.12 +1.25%" in body
    assert "MSFT 400.50 -0.50%" in body


def test_format_close_push_body_truncates() -> None:
    rows = [
        {"symbol": f"S{i}", "price": float(i), "percentChange": 0.0}
        for i in range(8)
    ]
    body = format_close_push_body(rows, max_symbols=6)
    assert "+2" in body
    assert "S0" in body
    assert "S7" not in body


def test_close_push_title_locale() -> None:
    assert close_push_title("en") == "US close · Watchlist"
    assert "自选" in close_push_title("zh_CN")
    assert "自選" in close_push_title("zh_TW")
