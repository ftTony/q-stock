"""Teaching FX rates, convert, repay — parity with frontend trading/fx-*.ts."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
from typing import TypedDict

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.ids import new_id
from app.models.paper import PaperAccount, PaperFxConversion, PaperFxRate, PaperPosition
from app.services import paper_wallets as wallets
from app.services import trading as trading_svc

PAPER_CURRENCIES = wallets.PAPER_CURRENCIES

TEACHING_FX_SEED: list[dict] = [
    {
        "base": "USD",
        "quote": "HKD",
        "rate": 7.8,
        "asOfDate": "1970-01-01",
        "source": "teaching-seed",
    },
    {
        "base": "USD",
        "quote": "CNY",
        "rate": 7.2,
        "asOfDate": "1970-01-01",
        "source": "teaching-seed",
    },
    {
        "base": "USD",
        "quote": "USDT",
        "rate": 1.0,
        "asOfDate": "1970-01-01",
        "source": "teaching-seed",
    },
]

QUOTE_CCY = {"stock": "USD", "hk": "HKD", "cn": "CNY", "crypto": "USDT"}


class FxQuote(TypedDict):
    base: str
    quote: str
    rate: float
    asOfDate: str
    source: str


def is_usd_hub_pair(from_ccy: str, to_ccy: str) -> bool:
    if from_ccy == to_ccy:
        return False
    return (from_ccy == "USD") != (to_ccy == "USD")


def invert_rate(rate: float) -> float:
    if not (rate > 0):
        raise AppError("Invalid FX rate", code="NO_FX_RATE", status_code=400)
    return 1.0 / rate


def utc_day_string(on_day: datetime | None = None) -> str:
    d = on_day or datetime.now(timezone.utc)
    return d.astimezone(timezone.utc).date().isoformat()


def compute_fx_amounts(from_amount: float, rate: float) -> dict[str, float]:
    if not (from_amount > 0) or from_amount != from_amount:  # NaN check
        raise AppError("Invalid FX amount", code="INVALID_FX_AMOUNT", status_code=400)
    if not (rate > 0):
        raise AppError("Invalid FX rate", code="NO_FX_RATE", status_code=400)
    return {"fromAmount": from_amount, "toAmount": from_amount * rate}


def compute_fx_borrow_delta(
    *,
    account_type: str,
    from_ccy: str,
    usd_wallet: float,
    from_amount: float,
    buying_power_usd: float,
) -> float:
    if from_ccy != "USD":
        return 0.0
    shortfall = max(0.0, from_amount - usd_wallet)
    if shortfall <= 1e-8:
        return 0.0
    if account_type != "margin":
        raise AppError("Insufficient cash", code="INSUFFICIENT_CASH", status_code=400)
    if buying_power_usd + 1e-8 < shortfall:
        raise AppError(
            "Insufficient buying power for FX",
            code="INSUFFICIENT_CASH",
            status_code=400,
        )
    return shortfall


def compute_repay_usd(
    *, amount: float, usd_wallet: float, borrowed: float
) -> dict[str, float]:
    if not (amount > 0) or amount != amount:
        raise AppError("Invalid repay amount", code="INVALID_REPAY", status_code=400)
    repaid = min(amount, usd_wallet, borrowed)
    return {
        "repaid": repaid,
        "borrowedBalance": borrowed - repaid,
        "usdWallet": usd_wallet - repaid,
    }


def resolve_teaching_rate_from_rows(
    from_ccy: str,
    to_ccy: str,
    rows: list[dict],
    on_day: datetime | None = None,
) -> FxQuote:
    if not is_usd_hub_pair(from_ccy, to_ccy):
        raise AppError("FX pair must cross USD", code="INVALID_FX_PAIR", status_code=400)
    day = utc_day_string(on_day)
    eligible = sorted(
        (r for r in rows if r["asOfDate"] <= day),
        key=lambda r: r["asOfDate"],
        reverse=True,
    )
    direct = next(
        (r for r in eligible if r["base"] == from_ccy and r["quote"] == to_ccy),
        None,
    )
    if direct:
        return {
            "base": from_ccy,
            "quote": to_ccy,
            "rate": float(direct["rate"]),
            "asOfDate": direct["asOfDate"],
            "source": direct["source"],
        }
    inverse = next(
        (r for r in eligible if r["base"] == to_ccy and r["quote"] == from_ccy),
        None,
    )
    if inverse:
        return {
            "base": from_ccy,
            "quote": to_ccy,
            "rate": invert_rate(float(inverse["rate"])),
            "asOfDate": inverse["asOfDate"],
            "source": inverse["source"],
        }
    raise AppError("No teaching FX rate", code="NO_FX_RATE", status_code=400)


async def resolve_teaching_rate(
    db: AsyncSession,
    from_ccy: str,
    to_ccy: str,
    on_day: datetime | None = None,
) -> FxQuote:
    day = utc_day_string(on_day)
    day_date = date.fromisoformat(day)
    res = await db.execute(
        select(PaperFxRate)
        .where(
            or_(
                (PaperFxRate.base == from_ccy) & (PaperFxRate.quote == to_ccy),
                (PaperFxRate.base == to_ccy) & (PaperFxRate.quote == from_ccy),
            ),
            PaperFxRate.asOfDate <= day_date,
        )
        .order_by(PaperFxRate.asOfDate.desc())
        .limit(20)
    )
    db_rows = [
        {
            "base": r.base,
            "quote": r.quote,
            "rate": float(r.rate),
            "asOfDate": r.asOfDate.isoformat()
            if hasattr(r.asOfDate, "isoformat")
            else str(r.asOfDate)[:10],
            "source": r.source,
        }
        for r in res.scalars()
    ]
    return resolve_teaching_rate_from_rows(
        from_ccy, to_ccy, [*db_rows, *TEACHING_FX_SEED], on_day
    )


def sum_wallets_in_reporting_usd(
    wallet_rows: list[dict], rates_per_usd: dict[str, float]
) -> float:
    total = 0.0
    for w in wallet_rows:
        ccy = str(w["currency"])
        bal = float(w["balance"])
        if ccy == "USD":
            total += bal
            continue
        per_usd = rates_per_usd.get(ccy)
        if per_usd is None or not (per_usd > 0):
            continue
        total += bal / per_usd
    return total


def position_notional_reporting_usd(
    asset_type: str, qty: float, price: float, rates_per_usd: dict[str, float]
) -> float:
    ccy = QUOTE_CCY.get(asset_type, "USD")
    native = qty * price
    if ccy == "USD":
        return native
    per_usd = rates_per_usd.get(ccy)
    if per_usd is None or not (per_usd > 0):
        return native
    return native / per_usd


async def load_usd_cross_rates(db: AsyncSession) -> dict[str, float]:
    out: dict[str, float] = {}
    for ccy in ("HKD", "CNY", "USDT"):
        q = await resolve_teaching_rate(db, "USD", ccy)
        out[ccy] = q["rate"]
    return out


async def convert_fx(
    db: AsyncSession,
    *,
    user_id: str,
    account_type: str,
    from_ccy: str,
    to_ccy: str,
    from_amount: float,
) -> dict:
    if from_ccy not in PAPER_CURRENCIES or to_ccy not in PAPER_CURRENCIES:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    if not is_usd_hub_pair(from_ccy, to_ccy):
        raise AppError("FX pair must cross USD", code="INVALID_FX_PAIR", status_code=400)

    account = await trading_svc.ensure_account(db, user_id, account_type)
    await wallets.ensure_wallets_for_account(db, account.id)

    quote = await resolve_teaching_rate(db, from_ccy, to_ccy)
    amounts = compute_fx_amounts(from_amount, quote["rate"])

    interest, interest_at = trading_svc.accrue_interest(
        account.accountType,
        Decimal(account.borrowedBalance or 0),
        Decimal(account.interestAccrued or 0),
        account.interestAccruedAt,
    )

    wallet_rows = await wallets.list_wallet_balances(db, account.id)
    rates = await load_usd_cross_rates(db)
    cash_usd = sum_wallets_in_reporting_usd(wallet_rows, rates)

    pos_res = await db.execute(
        select(PaperPosition).where(
            PaperPosition.userId == user_id,
            PaperPosition.accountType == account_type,
        )
    )
    gross = sum(
        position_notional_reporting_usd(
            p.assetType, float(p.qty), float(p.avgCost), rates
        )
        for p in pos_res.scalars()
    )
    metrics = trading_svc.account_metrics(
        account_type=account_type,
        cash=Decimal(str(cash_usd)),
        gross=Decimal(str(gross)),
        borrowed=Decimal(account.borrowedBalance or 0),
        interest=interest,
    )
    buying_power = float(metrics["buyingPower"])

    from_bal = float(await wallets.get_wallet_balance(db, account.id, from_ccy))
    usd_bal = (
        from_bal
        if from_ccy == "USD"
        else next(
            (float(w["balance"]) for w in wallet_rows if w["currency"] == "USD"),
            0.0,
        )
    )
    borrowed_usd_delta = compute_fx_borrow_delta(
        account_type=account_type,
        from_ccy=from_ccy,
        usd_wallet=usd_bal,
        from_amount=amounts["fromAmount"],
        buying_power_usd=buying_power,
    )

    if from_ccy != "USD" and from_bal + 1e-8 < amounts["fromAmount"]:
        raise AppError(
            "Insufficient wallet balance",
            code="INSUFFICIENT_CURRENCY",
            status_code=400,
        )

    borrowed = Decimal(account.borrowedBalance or 0)
    if borrowed_usd_delta > 0:
        borrowed += Decimal(str(borrowed_usd_delta))
        await wallets.adjust_wallet(db, account.id, "USD", borrowed_usd_delta)

    await wallets.adjust_wallet(db, account.id, from_ccy, -amounts["fromAmount"])
    await wallets.adjust_wallet(db, account.id, to_ccy, amounts["toAmount"])

    usd_after = await wallets.get_wallet_balance(db, account.id, "USD")
    account.borrowedBalance = borrowed
    account.cashBalance = usd_after
    account.interestAccrued = interest
    account.interestAccruedAt = interest_at

    rate_as_of = date.fromisoformat(quote["asOfDate"])
    db.add(
        PaperFxConversion(
            id=new_id(),
            accountId=account.id,
            userId=user_id,
            accountType=account_type,
            fromCurrency=from_ccy,
            toCurrency=to_ccy,
            fromAmount=Decimal(str(amounts["fromAmount"])),
            toAmount=Decimal(str(amounts["toAmount"])),
            rate=Decimal(str(quote["rate"])),
            rateAsOf=rate_as_of,
            borrowedUsdDelta=Decimal(str(borrowed_usd_delta)),
            createdAt=datetime.now(timezone.utc),
        )
    )
    await db.commit()
    return {
        "fromAmount": amounts["fromAmount"],
        "toAmount": amounts["toAmount"],
        "rate": quote["rate"],
        "rateAsOf": quote["asOfDate"],
        "borrowedUsdDelta": borrowed_usd_delta,
    }


async def repay_usd_debt(
    db: AsyncSession,
    *,
    user_id: str,
    amount: float,
) -> dict[str, float]:
    account = await trading_svc.ensure_account(db, user_id, "margin")
    await wallets.ensure_wallets_for_account(db, account.id)

    interest, interest_at = trading_svc.accrue_interest(
        "margin",
        Decimal(account.borrowedBalance or 0),
        Decimal(account.interestAccrued or 0),
        account.interestAccruedAt,
    )
    usd_wallet = float(await wallets.get_wallet_balance(db, account.id, "USD"))
    plan = compute_repay_usd(
        amount=amount,
        usd_wallet=usd_wallet,
        borrowed=float(account.borrowedBalance or 0),
    )
    if plan["repaid"] <= 0:
        raise AppError("Nothing to repay", code="INVALID_REPAY", status_code=400)

    await wallets.adjust_wallet(db, account.id, "USD", -plan["repaid"])
    account.borrowedBalance = Decimal(str(plan["borrowedBalance"]))
    account.cashBalance = Decimal(str(plan["usdWallet"]))
    account.interestAccrued = interest
    account.interestAccruedAt = interest_at
    await db.commit()
    return {"repaid": plan["repaid"], "borrowedBalance": plan["borrowedBalance"]}
