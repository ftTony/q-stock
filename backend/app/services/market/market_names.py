"""Seeded ticker display names + locale helpers (parity with src/lib/market-names.ts)."""

from __future__ import annotations

import re
from typing import Any

from app.services.market.symbols import normalize_cn_thscode

STOCK_NAMES: dict[str, str] = {
    "AAPL": "Apple Inc.",
    "MSFT": "Microsoft Corp.",
    "GOOGL": "Alphabet Inc.",
    "GOOG": "Alphabet Inc.",
    "AMZN": "Amazon.com Inc.",
    "NVDA": "NVIDIA Corp.",
    "META": "Meta Platforms",
    "TSLA": "Tesla Inc.",
    "JPM": "JPMorgan Chase",
    "BRK.A": "Berkshire Hathaway A",
    "BRK.B": "Berkshire Hathaway B",
    "BRK/A": "Berkshire Hathaway A",
    "BRK/B": "Berkshire Hathaway B",
    "MU": "Micron Technology",
    "AMD": "Advanced Micro Devices",
    "INTC": "Intel Corp.",
    "NFLX": "Netflix Inc.",
    "AVGO": "Broadcom Inc.",
    "SKHY": "SK hynix Inc.",
}

STOCK_NAMES_ZH: dict[str, str] = {
    "AAPL": "苹果",
    "MSFT": "微软",
    "GOOGL": "谷歌",
    "GOOG": "谷歌",
    "AMZN": "亚马逊",
    "NVDA": "英伟达",
    "META": "Meta",
    "TSLA": "特斯拉",
    "JPM": "摩根大通",
    "BRK.A": "伯克希尔A",
    "BRK.B": "伯克希尔B",
    "BRK/A": "伯克希尔A",
    "BRK/B": "伯克希尔B",
    "MU": "美光科技",
    "AMD": "超威半导体",
    "INTC": "英特尔",
    "NFLX": "奈飞",
    "AVGO": "博通",
    "SKHY": "SK海力士",
    "FUTU": "富途控股",
    "BABA": "阿里巴巴",
    "PDD": "拼多多",
    "BIDU": "百度",
    "JD": "京东",
    "NIO": "蔚来",
    "XPEV": "小鹏",
    "LI": "理想汽车",
}

HK_NAMES: dict[str, str] = {
    "00700": "腾讯控股",
    "09988": "阿里巴巴-SW",
    "03690": "美团-W",
    "01810": "小米集团-W",
    "00941": "中国移动",
    "01299": "友邦保险",
    "02318": "中国平安",
    "00388": "香港交易所",
}

HK_NAMES_EN: dict[str, str] = {
    "00700": "Tencent",
    "09988": "Alibaba-SW",
    "03690": "Meituan-W",
    "01810": "Xiaomi-W",
    "00941": "China Mobile",
    "01299": "AIA",
    "02318": "Ping An",
    "00388": "HKEX",
}

CN_NAMES: dict[str, str] = {
    "600519.SH": "贵州茅台",
    "000001.SZ": "平安银行",
    "000858.SZ": "五粮液",
    "601318.SH": "中国平安",
    "300750.SZ": "宁德时代",
    "002594.SZ": "比亚迪",
    "601012.SH": "隆基绿能",
    "000333.SZ": "美的集团",
}

CRYPTO_NAMES: dict[str, str] = {
    "BTC": "Bitcoin",
    "ETH": "Ethereum",
    "SOL": "Solana",
    "BNB": "BNB",
    "XRP": "XRP",
    "ADA": "Cardano",
    "DOGE": "Dogecoin",
    "AVAX": "Avalanche",
}

CRYPTO_NAMES_ZH: dict[str, str] = {
    "BTC": "比特币",
    "ETH": "以太坊",
    "SOL": "Solana",
    "BNB": "BNB",
    "XRP": "瑞波币",
    "ADA": "艾达币",
    "DOGE": "狗狗币",
    "AVAX": "雪崩",
}

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_VENDOR_SUFFIX_RE = re.compile(r"\((Longbridge|Futu|HK|Binance|OKX)\)$", re.I)


def prefer_chinese_names(locale: str | None) -> bool:
    if not locale:
        return False
    return locale == "zh" or locale.startswith("zh-")


def is_latin_only_name(name: str) -> bool:
    trimmed = name.strip()
    return bool(trimmed) and _CJK_RE.search(trimmed) is None


def seeded_display_name(
    symbol: str,
    asset_type: str,
    locale: str | None = None,
) -> str | None:
    key = symbol.upper().strip()
    want_zh = prefer_chinese_names(locale)

    if asset_type == "crypto":
        # Accept BTCUSDT → BTC for seed lookup.
        base = key.replace("USDT", "").replace("USD", "")
        if want_zh:
            return CRYPTO_NAMES_ZH.get(base) or CRYPTO_NAMES.get(base)
        return CRYPTO_NAMES.get(base)

    if asset_type == "hk":
        digits = "".join(c for c in key if c.isdigit())
        padded = digits.zfill(5) if digits else key
        if want_zh:
            return HK_NAMES.get(padded) or HK_NAMES.get(key)
        return HK_NAMES_EN.get(padded) or HK_NAMES_EN.get(key)

    if asset_type == "cn":
        ths = normalize_cn_thscode(key)
        if want_zh:
            return CN_NAMES.get(ths)
        return None

    if want_zh:
        return STOCK_NAMES_ZH.get(key) or STOCK_NAMES.get(key)
    return STOCK_NAMES.get(key)


def localized_name_from_quote(
    quote: dict[str, Any] | None,
    locale: str | None = None,
) -> str | None:
    if not quote:
        return None
    zh = (quote.get("nameZh") or "").strip() or None
    en = (quote.get("nameEn") or "").strip() or None
    legacy = (quote.get("name") or "").strip() or None
    if prefer_chinese_names(locale):
        return zh or legacy or en
    return en or legacy or zh


def needs_search_name_enrichment(
    row: dict[str, Any],
    locale: str | None = None,
) -> bool:
    desc = (row.get("description") or "").strip()
    if not desc:
        return True
    sym = str(row.get("symbol") or "").strip().upper()
    compact = re.sub(r"\s+", "", desc).upper()
    if desc.upper() == sym:
        return True
    if compact in {f"{sym}(LONGBRIDGE)", f"{sym}(FUTU)"}:
        return True
    if _VENDOR_SUFFIX_RE.search(desc):
        return True
    if prefer_chinese_names(locale) and is_latin_only_name(desc):
        return True
    return False


def enrich_search_results_seeded(
    results: list[dict[str, Any]],
    locale: str | None = None,
) -> list[dict[str, Any]]:
    """Apply static seed names before optional live-quote enrichment."""
    if not results:
        return results
    want_zh = prefer_chinese_names(locale)
    out: list[dict[str, Any]] = []
    for row in results:
        next_row = dict(row)
        sym = str(next_row.get("symbol") or "")
        asset = str(next_row.get("assetType") or "stock")
        seeded = seeded_display_name(sym, asset, locale)
        if want_zh and seeded and not is_latin_only_name(seeded):
            next_row["description"] = seeded
        elif needs_search_name_enrichment(next_row, locale) and seeded:
            next_row["description"] = seeded
        out.append(next_row)
    return out
