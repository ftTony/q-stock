from fastapi import APIRouter

from app.api.v1 import (
    admin_learn,
    ai,
    alerts,
    auth,
    auth_oauth,
    billing,
    billing_stripe,
    broker_oauth,
    comments,
    health,
    market,
    market_advanced,
    market_content,
    mcp_tokens,
    push,
    research_cards,
    review,
    screener,
    strategies,
    strategy_lab,
    strategy_mining,
    trade_notifies,
    trade_password,
    trading,
    user,
    user_chart,
    user_credentials,
    watchlist,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(auth_oauth.router, prefix="/auth", tags=["auth"])
api_router.include_router(market.router, tags=["market"])
api_router.include_router(market_advanced.router, tags=["market-advanced"])
api_router.include_router(market_content.router, tags=["market-content"])
api_router.include_router(screener.router, tags=["screener"])
api_router.include_router(watchlist.router, tags=["watchlist"])
api_router.include_router(trading.router, prefix="/trading", tags=["trading"])
api_router.include_router(trade_password.router, prefix="/trading", tags=["trading"])
api_router.include_router(strategy_mining.router, tags=["strategies-mining"])
# Lab static paths (basket/compare/share) before /strategies/{id}
api_router.include_router(strategy_lab.router, tags=["strategies-lab"])
api_router.include_router(strategies.router, tags=["strategies"])
api_router.include_router(user.router, tags=["user"])
api_router.include_router(mcp_tokens.router, tags=["user"])
api_router.include_router(user_chart.router, tags=["user"])
api_router.include_router(user_credentials.router, tags=["user"])
api_router.include_router(alerts.router, tags=["alerts"])
api_router.include_router(trade_notifies.router, tags=["trade-notifies"])
api_router.include_router(comments.router, tags=["comments"])
api_router.include_router(research_cards.router, tags=["research-cards"])
api_router.include_router(review.router, tags=["review"])
api_router.include_router(billing.router, tags=["billing"])
api_router.include_router(billing_stripe.router, tags=["billing"])
api_router.include_router(billing_stripe.webhook_router, tags=["billing"])
api_router.include_router(broker_oauth.router, tags=["oauth"])
api_router.include_router(push.router, tags=["push"])
api_router.include_router(admin_learn.router, tags=["admin-learn"])
api_router.include_router(ai.router, tags=["ai"])
