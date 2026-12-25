"""Build + send watchlist close digest email (parity with watchlist-digest-email.ts)."""

from __future__ import annotations

import html
from typing import Any

from app.core.settings import get_settings
from app.worker.mail import send_email


def _app_base_url() -> str:
    return (get_settings().app_url or "http://localhost:3000").rstrip("/")


def _localized_path(locale: str, path: str = "/") -> str:
    raw = path if path.startswith("/") else f"/{path}"
    suffix = "" if raw == "/" else raw
    if not locale or locale == "en":
        return suffix or "/"
    return f"/{locale}{suffix}"


def _watchlist_url(locale: str) -> str:
    return f"{_app_base_url()}{_localized_path(locale, '/watchlist')}"


def _format_price(n: float | None) -> str:
    if n is None:
        return "—"
    abs_n = abs(n)
    digits = 4 if abs_n < 1 else 2
    return f"{n:,.{digits}f}"


def _format_pct(n: float | None) -> str:
    if n is None:
        return "—"
    sign = "+" if n > 0 else ""
    return f"{sign}{n:.2f}%"


def _asset_label(asset_type: str, locale: str) -> str:
    if locale == "en":
        return {"hk": "HK", "crypto": "Crypto", "cn": "CN"}.get(asset_type, "US")
    return {"hk": "港股", "crypto": "加密", "cn": "A股"}.get(asset_type, "美股")


def _pct_color(n: float | None) -> str:
    if n is None or n == 0:
        return "#64748b"
    return "#16a34a" if n > 0 else "#dc2626"


def _copy(locale: str) -> dict[str, Any]:
    if locale == "en":
        return {
            "title": "Watchlist close digest",
            "subtitle": lambda d: f"US session {d} · after close",
            "market": "US market sentiment",
            "headers": ("Symbol", "Close", "Change", "Sentiment", "AI advice"),
            "empty": "No watchlist quotes available.",
            "subject": lambda d: f"Q-Stock watchlist digest · {d}",
            "cta": "Open watchlist",
        }
    if locale == "zh-TW":
        return {
            "title": "自選股收盤摘要",
            "subtitle": lambda d: f"美股交易日 {d} · 收盤後",
            "market": "美股市場情緒",
            "headers": ("標的", "收盤價", "漲跌幅", "市場情緒", "AI 建議"),
            "empty": "暫無自選行情。",
            "subject": lambda d: f"錢力股自選摘要 · {d}",
            "cta": "打開自選",
        }
    return {
        "title": "自选股收盘摘要",
        "subtitle": lambda d: f"美股交易日 {d} · 收盘后",
        "market": "美股市场情绪",
        "headers": ("标的", "收盘价", "涨跌幅", "市场情绪", "AI建议"),
        "empty": "暂无自选行情。",
        "subject": lambda d: f"钱力股自选摘要 · {d}",
        "cta": "打开自选",
    }


def _row_html(row: dict[str, Any], locale: str) -> str:
    sym = html.escape(str(row.get("symbol") or ""))
    market = html.escape(_asset_label(str(row.get("assetType") or "stock"), locale))
    price_raw = row.get("price")
    pct_raw = row.get("percentChange")
    price_n = float(price_raw) if isinstance(price_raw, (int, float)) else None
    pct_n = float(pct_raw) if isinstance(pct_raw, (int, float)) else None
    price = html.escape(_format_price(price_n))
    pct = html.escape(_format_pct(pct_n))
    color = _pct_color(pct_n)
    sentiment = html.escape(str(row.get("sentiment") or "—"))
    ai = html.escape(str(row.get("aiAdvice") or "—"))
    return f"""<tr>
    <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-weight:600">{sym}<br/><span style="font-size:11px;font-weight:400;color:#94a3b8">{market}</span></td>
    <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums">{price}</td>
    <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;color:{color};font-variant-numeric:tabular-nums">{pct}</td>
    <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569">{sentiment}</td>
    <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155">{ai}</td>
  </tr>"""


def build_digest_html(payload: dict[str, Any]) -> str:
    locale = str(payload.get("locale") or "zh-CN")
    t = _copy(locale)
    base = _app_base_url()
    logo = f"{base}/logo-dark.png"
    watchlist_href = _watchlist_url(locale)
    rows = payload.get("rows") if isinstance(payload.get("rows"), list) else []
    body_rows = (
        "".join(_row_html(r, locale) for r in rows if isinstance(r, dict))
        if rows
        else f'<tr><td colspan="5" style="padding:16px;color:#64748b">{html.escape(t["empty"])}</td></tr>'
    )
    trade_date = str(payload.get("tradeDate") or "")
    market_sentiment = html.escape(str(payload.get("marketSentiment") or "—"))
    return f"""<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.55;color:#1a1a1a;max-width:720px;margin:0 auto">
    <div style="padding:24px 20px;border-radius:12px;background:linear-gradient(135deg,#0b1220 0%,#1e3a5f 100%);color:#fff">
      <img src="{logo}" alt="钱力股 Q-Stock" width="120" height="106" style="display:block;height:40px;width:auto;max-width:160px;margin:0 0 12px;border:0" />
      <h1 style="margin:0;font-size:20px;font-weight:600">{html.escape(t["title"])}</h1>
      <p style="margin:6px 0 0;opacity:0.9;font-size:13px">{html.escape(t["subtitle"](trade_date))}</p>
    </div>
    <p style="margin:16px 8px 8px;font-size:13px;color:#475569">
      <strong>{html.escape(t["market"])}</strong>：{market_sentiment}
    </p>
    <table style="width:100%;border-collapse:collapse;margin:8px 0 16px;font-size:13px">
      <thead>
        <tr style="background:#f1f5f9;color:#475569;text-align:left">
          <th style="padding:8px;font-weight:600">{html.escape(t["headers"][0])}</th>
          <th style="padding:8px;font-weight:600;text-align:right">{html.escape(t["headers"][1])}</th>
          <th style="padding:8px;font-weight:600;text-align:right">{html.escape(t["headers"][2])}</th>
          <th style="padding:8px;font-weight:600">{html.escape(t["headers"][3])}</th>
          <th style="padding:8px;font-weight:600">{html.escape(t["headers"][4])}</th>
        </tr>
      </thead>
      <tbody>{body_rows}</tbody>
    </table>
    <p style="margin:0 8px 20px">
      <a href="{watchlist_href}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#3b82f6;color:#fff;text-decoration:none;font-size:14px">{html.escape(t["cta"])}</a>
    </p>
    <p style="font-size:12px;color:#94a3b8;padding:0 8px 8px;margin:0">钱力股 Q-STOCK · 行情与提醒仅供参考，不构成投资建议。<br/>Market data and alerts are for reference only — not investment advice.</p>
  </div>"""


def build_digest_text(payload: dict[str, Any]) -> str:
    locale = str(payload.get("locale") or "zh-CN")
    t = _copy(locale)
    trade_date = str(payload.get("tradeDate") or "")
    rows = payload.get("rows") if isinstance(payload.get("rows"), list) else []
    lines = [
        t["title"],
        t["subtitle"](trade_date),
        f"{t['market']}: {payload.get('marketSentiment') or '—'}",
        "",
    ]
    for r in rows:
        if not isinstance(r, dict):
            continue
        price_raw = r.get("price")
        pct_raw = r.get("percentChange")
        price_n = float(price_raw) if isinstance(price_raw, (int, float)) else None
        pct_n = float(pct_raw) if isinstance(pct_raw, (int, float)) else None
        lines.append(
            f"{r.get('symbol')} ({_asset_label(str(r.get('assetType') or 'stock'), locale)})  "
            f"{_format_price(price_n)}  {_format_pct(pct_n)}  | "
            f"{r.get('sentiment') or '—'} | {r.get('aiAdvice') or '—'}"
        )
    lines.extend(["", f"{t['cta']}: {_watchlist_url(locale)}"])
    return "\n".join(lines)


async def send_watchlist_digest_for_user(
    *,
    to: str,
    payload: dict[str, Any],
) -> bool:
    locale = str(payload.get("locale") or "zh-CN")
    t = _copy(locale)
    trade_date = str(payload.get("tradeDate") or "")
    return await send_email(
        to=to,
        subject=t["subject"](trade_date),
        body=build_digest_text(payload),
        html=build_digest_html(payload),
    )
