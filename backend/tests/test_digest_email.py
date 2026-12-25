"""Digest email builders (no SMTP)."""

from app.services.digest_email import build_digest_html, build_digest_text
from app.services.digest_gather import locale_from_user


def test_locale_from_user() -> None:
    assert locale_from_user("en") == "en"
    assert locale_from_user("zh_TW") == "zh-TW"
    assert locale_from_user("zh-CN") == "zh-CN"
    assert locale_from_user(None) == "zh-CN"


def test_build_digest_text_and_html() -> None:
    payload = {
        "tradeDate": "2026-03-25",
        "locale": "zh-CN",
        "marketSentiment": "score 0.40 · bull 55%",
        "rows": [
            {
                "symbol": "AAPL",
                "assetType": "stock",
                "price": 190.1,
                "percentChange": 1.2,
                "sentiment": "bull 60%",
                "aiAdvice": "→ neutral (50%) hold",
            }
        ],
    }
    text = build_digest_text(payload)
    assert "自选股收盘摘要" in text
    assert "AAPL" in text
    assert "打开自选" in text

    html = build_digest_html(payload)
    assert "AAPL" in html
    assert "自选股收盘摘要" in html
    assert "watchlist" in html
