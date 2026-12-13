import datetime
import uuid

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Credit_Grant(Base):
    """
    AI credits an account received at once: one plan renewal or one pack
    (app/services/credits.py, docs/billing.md). `remaining` goes down as
    credits are spent and never below 0. A grant past `expires_at` counts for
    nothing. `source_id` is the Stripe event that paid for it, unique so a
    retried event grants nothing twice. Goes with the account.
    """

    __tablename__ = "credit_grants"

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    account_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auth.users.id", ondelete="CASCADE"))
    # "plan" (spent first) or "pack".
    bucket: Mapped[str] = mapped_column(String(8))
    credits: Mapped[int]
    remaining: Mapped[int]
    expires_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True))
    source_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint("remaining >= 0 AND remaining <= credits", name="credit_grants_remaining"),
        CheckConstraint("bucket IN ('plan', 'pack')", name="credit_grants_bucket"),
        Index("ix_credit_grants_account", "account_id", "expires_at"),
    )


class Credit_Spend(Base):
    """One AI action paid for with credits: what it was and how many. The
    account's history, and the numbers behind a refund question. Goes with the
    account."""

    __tablename__ = "credit_spends"

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    account_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auth.users.id", ondelete="CASCADE"))
    action: Mapped[str] = mapped_column(String(32))
    credits: Mapped[int]
    # Which grants paid for it, {grant id: credits}, so a refund puts the
    # credits back where they came from.
    taken: Mapped[dict] = mapped_column(JSONB)
    refunded: Mapped[bool] = mapped_column(server_default=text("false"))
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    __table_args__ = (Index("ix_credit_spends_account", "account_id", "created_at"),)


class Billing_Customer(Base):
    """An account's Stripe customer and its plan subscription, as the last
    Stripe event told it. No card data: Stripe keeps that. Goes with the
    account (the Stripe customer stays in Stripe)."""

    __tablename__ = "billing_customers"

    account_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("auth.users.id", ondelete="CASCADE"), primary_key=True
    )
    stripe_customer_id: Mapped[str] = mapped_column(String(255), unique=True)
    subscription_id: Mapped[str | None] = mapped_column(String(255))
    # Stripe's own word: active, past_due, canceled and so on.
    subscription_status: Mapped[str | None] = mapped_column(String(32))
    current_period_end: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Stripe_Event(Base):
    """Every Stripe event the webhook handled, by Stripe's id, so a retried
    event does nothing the second time."""

    __tablename__ = "stripe_events"

    event_id: Mapped[str] = mapped_column(String(255), primary_key=True)
    type: Mapped[str] = mapped_column(String(64))
    received_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
