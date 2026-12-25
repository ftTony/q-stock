"""Unit tests for sitemap helpers (no DB / network)."""

from __future__ import annotations

from app.services.seo_sitemap import (
    LAYOUT,
    _index,
    _is_ticker,
    _seed,
    _urlset,
    rank_limit,
)


def test_layout_marker() -> None:
    assert LAYOUT.startswith("py")


def test_is_ticker_markets() -> None:
    assert _is_ticker("stock", "AAPL")
    assert _is_ticker("hk", "00700")
    assert _is_ticker("cn", "600519.SH")
    assert _is_ticker("crypto", "BTCUSDT")
    assert not _is_ticker("hk", "700")
    assert not _is_ticker("stock", "苹果")


def test_seed_nonempty() -> None:
    for m in ("stock", "hk", "cn", "crypto"):
        assert len(_seed(m)) >= 3


def test_rank_limit_bounds(monkeypatch) -> None:
    monkeypatch.setenv("SITEMAP_RANK_LIMIT", "10")
    assert rank_limit() == 30
    monkeypatch.setenv("SITEMAP_RANK_LIMIT", "999")
    assert rank_limit() == 400
    monkeypatch.delenv("SITEMAP_RANK_LIMIT", raising=False)
    assert rank_limit() == 120


def test_urlset_and_index_escape() -> None:
    xml = _urlset(["https://example.com/a&b"])
    assert "&amp;" in xml
    assert "<urlset" in xml
    idx = _index(["https://example.com/sitemap/stock.xml"])
    assert "<sitemapindex" in idx
    assert "stock.xml" in idx
