"""Request and response shapes for routers/billing.py (docs/billing.md)."""

import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class Costs(BaseModel):
    """Credits each AI action costs."""

    tailor: int
    form_answer: int
    cover_letter: int
    resume_read: int


class Pack(BaseModel):
    credits: int
    available: bool


class Plan(BaseModel):
    # Stripe's own word (active, past_due, canceled), None before any checkout.
    status: str | None
    renews_at: datetime.datetime | None
    monthly_credits: int


class BillingStatus(BaseModel):
    enabled: bool
    plan_credits: int = 0
    pack_credits: int = 0
    total_credits: int = 0
    plan: Plan | None = None
    packs: list[Pack] = []
    costs: Costs | None = None


class CheckoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["plan", "pack"]
    # Required for a pack: 500, 1000 or 2000.
    credits: Literal[500, 1000, 2000] | None = None


class RedirectURL(BaseModel):
    url: str
