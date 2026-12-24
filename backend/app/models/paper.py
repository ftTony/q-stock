from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Float,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.enums import (
    AccountType,
    AssetType,
    OrderSide,
    OrderStatus,
    OrderType,
    TradeNotifyKind,
)


class PaperAccount(Base):
    __tablename__ = "PaperAccount"
    __table_args__ = (
        UniqueConstraint("userId", "accountType", name="PaperAccount_userId_accountType_key"),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    userId: Mapped[str] = mapped_column(
        String, ForeignKey("User.id", ondelete="CASCADE")
    )
    accountType: Mapped[str] = mapped_column(AccountType, default="cash", nullable=False)
    cashBalance: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    currency: Mapped[str] = mapped_column(String, default="USD")
    # Outstanding margin borrowing (margin accounts only).
    borrowedBalance: Mapped[Decimal] = mapped_column(
        Numeric(18, 4), default=Decimal("0"), nullable=False
    )
    # Accrued interest on borrowed balance (margin accounts only).
    interestAccrued: Mapped[Decimal] = mapped_column(
        Numeric(18, 4), default=Decimal("0"), nullable=False
    )
    # Last time interest was accrued.
    interestAccruedAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    dayStartEquity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    dayStartDate: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class PaperRiskSettings(Base):
    __tablename__ = "PaperRiskSettings"

    userId: Mapped[str] = mapped_column(
        String, ForeignKey("User.id", ondelete="CASCADE"), primary_key=True
    )
    maxPositionPctPerSymbol: Mapped[float] = mapped_column(Float, default=20)
    maxGrossExposurePct: Mapped[float] = mapped_column(Float, default=80)
    maxDailyLossPct: Mapped[float] = mapped_column(Float, default=5)
    maxOrderNotionalPct: Mapped[float | None] = mapped_column(Float)
    softOnly: Mapped[bool] = mapped_column(Boolean, default=True)
    requireEmotionCheck: Mapped[bool] = mapped_column(Boolean, default=False)
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class PaperPosition(Base):
    __tablename__ = "PaperPosition"
    __table_args__ = (
        UniqueConstraint(
            "userId",
            "accountType",
            "symbol",
            "assetType",
            name="PaperPosition_userId_accountType_symbol_assetType_key",
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    userId: Mapped[str] = mapped_column(String, ForeignKey("User.id", ondelete="CASCADE"))
    accountType: Mapped[str] = mapped_column(AccountType, default="cash", nullable=False)
    symbol: Mapped[str] = mapped_column(String, nullable=False)
    assetType: Mapped[str] = mapped_column(AssetType, nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    avgCost: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class PaperOrder(Base):
    __tablename__ = "PaperOrder"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    userId: Mapped[str] = mapped_column(String, ForeignKey("User.id", ondelete="CASCADE"))
    accountType: Mapped[str] = mapped_column(AccountType, default="cash", nullable=False)
    symbol: Mapped[str] = mapped_column(String, nullable=False)
    assetType: Mapped[str] = mapped_column(AssetType, nullable=False)
    side: Mapped[str] = mapped_column(OrderSide, nullable=False)
    type: Mapped[str] = mapped_column(OrderType, nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    limitPrice: Mapped[Decimal | None] = mapped_column(Numeric(18, 8))
    stopPrice: Mapped[Decimal | None] = mapped_column(Numeric(18, 8))
    status: Mapped[str] = mapped_column(OrderStatus, default="pending")
    filledPrice: Mapped[Decimal | None] = mapped_column(Numeric(18, 8))
    filledAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    rejectReason: Mapped[str | None] = mapped_column(String)
    emotionTags: Mapped[list[str] | None] = mapped_column(ARRAY(Text), default=list)
    invalidationNote: Mapped[str | None] = mapped_column(String)
    strategyId: Mapped[str | None] = mapped_column(
        String, ForeignKey("Strategy.id", ondelete="SET NULL")
    )
    riskSnapshot: Mapped[dict | None] = mapped_column(JSONB)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class TradeNotify(Base):
    """In-app bell events for paper place / fill / reject (no email in v1)."""

    __tablename__ = "TradeNotify"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    userId: Mapped[str] = mapped_column(String, ForeignKey("User.id", ondelete="CASCADE"))
    orderId: Mapped[str] = mapped_column(String, nullable=False)
    kind: Mapped[str] = mapped_column(TradeNotifyKind, nullable=False)
    symbol: Mapped[str] = mapped_column(String, nullable=False)
    assetType: Mapped[str] = mapped_column(AssetType, nullable=False)
    side: Mapped[str] = mapped_column(OrderSide, nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    price: Mapped[Decimal | None] = mapped_column(Numeric(18, 8))
    rejectReason: Mapped[str | None] = mapped_column(String)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    readAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PaperCashWallet(Base):
    """Per-currency cash balance for a paper account (cash or margin book)."""

    __tablename__ = "PaperCashWallet"
    __table_args__ = (
        UniqueConstraint(
            "accountId", "currency", name="PaperCashWallet_accountId_currency_key"
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    accountId: Mapped[str] = mapped_column(
        String, ForeignKey("PaperAccount.id", ondelete="CASCADE")
    )
    currency: Mapped[str] = mapped_column(String, nullable=False)
    balance: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class PaperFxRate(Base):
    """Daily teaching FX rate (USD hub pairs). rate = quote per 1 base."""

    __tablename__ = "PaperFxRate"
    __table_args__ = (
        UniqueConstraint(
            "base", "quote", "asOfDate", name="PaperFxRate_base_quote_asOfDate_key"
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    base: Mapped[str] = mapped_column(String, nullable=False)
    quote: Mapped[str] = mapped_column(String, nullable=False)
    rate: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    asOfDate: Mapped[date] = mapped_column(Date, nullable=False)
    source: Mapped[str] = mapped_column(String, nullable=False)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class PaperFxConversion(Base):
    """Explicit FX conversion ledger for paper books."""

    __tablename__ = "PaperFxConversion"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    accountId: Mapped[str] = mapped_column(
        String, ForeignKey("PaperAccount.id", ondelete="CASCADE")
    )
    userId: Mapped[str] = mapped_column(String, nullable=False)
    accountType: Mapped[str] = mapped_column(AccountType, nullable=False)
    fromCurrency: Mapped[str] = mapped_column(String, nullable=False)
    toCurrency: Mapped[str] = mapped_column(String, nullable=False)
    fromAmount: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    toAmount: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    rate: Mapped[Decimal] = mapped_column(Numeric(18, 8), nullable=False)
    rateAsOf: Mapped[date] = mapped_column(Date, nullable=False)
    borrowedUsdDelta: Mapped[Decimal] = mapped_column(
        Numeric(18, 4), default=Decimal("0"), nullable=False
    )
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class PaperEquitySnapshot(Base):
    """Daily equity snapshot for paper books (v1: cash only)."""

    __tablename__ = "PaperEquitySnapshot"
    __table_args__ = (
        UniqueConstraint(
            "userId",
            "accountType",
            "asOfDate",
            name="PaperEquitySnapshot_userId_accountType_asOfDate_key",
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    userId: Mapped[str] = mapped_column(
        String, ForeignKey("User.id", ondelete="CASCADE")
    )
    accountType: Mapped[str] = mapped_column(AccountType, default="cash", nullable=False)
    asOfDate: Mapped[date] = mapped_column(Date, nullable=False)
    equity: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    cashUsd: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    positionsValueUsd: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    borrowedUsd: Mapped[Decimal] = mapped_column(
        Numeric(18, 4), default=Decimal("0"), nullable=False
    )
    source: Mapped[str] = mapped_column(String, nullable=False)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
