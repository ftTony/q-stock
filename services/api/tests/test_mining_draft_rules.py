from app.strategy.jobs.mining_tick import _draft_rules_from_factor


def test_draft_rsi_maps_to_rsi_threshold():
    draft = _draft_rules_from_factor("rsi_14")
    assert draft["entry"][0]["type"] == "rsi_threshold"
    assert draft["entry"][0]["period"] == 14
    assert draft["exit"][0]["type"] == "rsi_threshold"


def test_draft_mom_maps_to_momentum_pct():
    draft = _draft_rules_from_factor("mom_20")
    assert draft["entry"][0]["type"] == "momentum_pct"
    assert draft["entry"][0]["lookback"] == 20


def test_draft_qlib_roc_maps_to_momentum_pct():
    draft = _draft_rules_from_factor("qlib_roc10")
    assert draft["entry"][0]["type"] == "momentum_pct"
    assert draft["entry"][0]["lookback"] == 10


def test_draft_pct_from_high_maps_drawdown_exit():
    draft = _draft_rules_from_factor("pct_from_high_60")
    assert draft["exit"][0]["type"] == "drawdown_from_high"
    assert draft["exit"][0]["lookback"] == 60
