"""Learn import validation (no DB)."""

from __future__ import annotations

from app.services.learn_import import encode_body, validate_learn_import


def _base(**overrides):
    item = {
        "slug": "sample-article",
        "category": "basics",
        "status": "draft",
        "title": {"zh-CN": "标题", "en": "Title"},
        "summary": {"zh-CN": "摘要", "en": "Summary"},
        "paragraphs": {"zh-CN": ["一段"], "en": ["One"]},
    }
    item.update(overrides)
    return item


def test_validate_ok_draft() -> None:
    assert validate_learn_import(_base()) is None


def test_validate_rejects_bad_slug() -> None:
    assert validate_learn_import(_base(slug="Bad Slug")) is not None


def test_validate_published_needs_en() -> None:
    item = _base(status="published")
    item["paragraphs"] = {"zh-CN": ["一段"]}
    item["title"] = {"zh-CN": "标题"}
    item["summary"] = {"zh-CN": "摘要"}
    err = validate_learn_import(item)
    assert err and "en" in err


def test_encode_body_plain() -> None:
    body = encode_body(_base(), "zh-CN")
    assert body == ["一段"]


def test_encode_body_rich() -> None:
    item = _base(
        sections={"zh-CN": [{"type": "h2", "text": "H"}]},
        faq={"zh-CN": [{"q": "Q", "a": "A"}]},
    )
    body = encode_body(item, "zh-CN")
    assert isinstance(body, dict)
    assert body["v"] == 2
    assert body["sections"][0]["type"] == "h2"
