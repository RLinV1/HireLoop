"""
Stripe Billing for AI credits (docs/billing.md): customers, Checkout, the
Customer Portal, and the webhook's signature check and events. Every call to
Stripe is here, and none happens unless BILLING_ENABLED is set
(routers/billing.py checks it first).

Stripe keeps cards and invoices. HireLoop keeps only the account's Stripe
customer id, its plan's state, and the credits (services/credits.py): Stripe's
own billing credits apply at invoice time, so they can't stop an AI call when
a user runs out.

Credits come only from webhook events whose signature checks out, never from
the page Checkout returns to: anyone can open that page.

Functions flush and never commit.
"""

import datetime
import hashlib
import hmac
import logging
import time
import uuid
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.models.billing import Billing_Customer, Stripe_Event
from app.services import credits

log = logging.getLogger(__name__)

# How old a webhook signature may be, as Stripe's own libraries allow.
SIGNATURE_TOLERANCE_SECONDS = 300

# Pack sizes in credits, and the setting holding each one's Stripe Price id.
PACKS = {500: "stripe_price_pack_500", 1000: "stripe_price_pack_1000", 2000: "stripe_price_pack_2000"}


class StripeError(Exception):
    """Stripe could not be reached, or answered with an error."""


class BadSignature(Exception):
    """A webhook request whose Stripe-Signature does not check out."""


def key_problem(settings: Settings | None = None) -> str | None:
    """Why Stripe can't be called with the configured key, or None."""
    settings = settings or get_settings()
    key = settings.stripe_secret_key
    if not key:
        return "STRIPE_SECRET_KEY is not set."
    if "_live_" in key and not settings.stripe_allow_live:
        return "A live Stripe key is set but STRIPE_ALLOW_LIVE is not."
    return None


def pack_price(size: int) -> str | None:
    setting = PACKS.get(size)
    if setting is None:
        return None
    return getattr(get_settings(), setting) or None


def _http() -> httpx.AsyncClient:
    """Tests swap this for a MockTransport."""
    return httpx.AsyncClient(timeout=httpx.Timeout(20.0))


async def _post(path: str, data: dict[str, str]) -> dict[str, Any]:
    settings = get_settings()
    problem = key_problem(settings)
    if problem:
        raise StripeError(problem)
    try:
        async with _http() as client:
            res = await client.post(
                f"{settings.stripe_api_url.rstrip('/')}/{path}",
                data=data,
                headers={"Authorization": f"Bearer {settings.stripe_secret_key}"},
            )
    except httpx.HTTPError as err:
        raise StripeError(f"Stripe could not be reached: {err.__class__.__name__}") from err
    if res.status_code >= 400:
        message = (res.json().get("error") or {}).get("message", "") if res.headers.get(
            "content-type", ""
        ).startswith("application/json") else ""
        raise StripeError(f"Stripe answered {res.status_code}. {message}".strip())
    return res.json()


async def customer_for(db: AsyncSession, account_id: uuid.UUID, email: str) -> str:
    """The account's Stripe customer id, made on first use."""
    existing = await db.get(Billing_Customer, account_id)
    if existing:
        return existing.stripe_customer_id
    made = await _post("customers", {"email": email, "metadata[account_id]": str(account_id)})
    await db.execute(
        insert(Billing_Customer)
        .values(account_id=account_id, stripe_customer_id=made["id"])
        .on_conflict_do_nothing(index_elements=["account_id"])
    )
    await db.flush()
    # A second click that raced this one made its own customer first: use the
    # stored one. The extra customer in Stripe has no subscription and no charge.
    row = await db.get(Billing_Customer, account_id, populate_existing=True)
    return row.stripe_customer_id


async def checkout_url(
    db: AsyncSession, account_id: uuid.UUID, email: str, pack: int | None
) -> str:
    """A Stripe Checkout page for the plan (pack None) or a pack."""
    settings = get_settings()
    price = settings.stripe_price_plan if pack is None else pack_price(pack)
    if not price:
        raise StripeError("That plan or pack has no Stripe price set.")
    customer = await customer_for(db, account_id, email)
    base = settings.web_url.rstrip("/")
    data = {
        "customer": customer,
        "client_reference_id": str(account_id),
        "line_items[0][price]": price,
        "line_items[0][quantity]": "1",
        "success_url": f"{base}/settings?billing=done",
        "cancel_url": f"{base}/settings?billing=cancelled",
        "metadata[account_id]": str(account_id),
    }
    if pack is None:
        data["mode"] = "subscription"
        data["subscription_data[metadata][account_id]"] = str(account_id)
    else:
        data["mode"] = "payment"
        data["metadata[pack]"] = str(pack)
    session = await _post("checkout/sessions", data)
    return session["url"]


async def portal_url(db: AsyncSession, account_id: uuid.UUID) -> str | None:
    """A Stripe Customer Portal page (cancel, card, invoices), or None for an
    account that never checked out."""
    row = await db.get(Billing_Customer, account_id)
    if row is None:
        return None
    base = get_settings().web_url.rstrip("/")
    session = await _post(
        "billing_portal/sessions",
        {"customer": row.stripe_customer_id, "return_url": f"{base}/settings"},
    )
    return session["url"]


# ---------------------------------------------------------------- webhook


def verify(payload: bytes, header: str | None, secret: str, now: float | None = None) -> None:
    """Raise BadSignature unless `header` (Stripe-Signature) signs `payload`
    with `secret` and is at most five minutes old."""
    if not secret or not header:
        raise BadSignature("No signature or no secret.")
    timestamp = None
    signatures = []
    for part in header.split(","):
        key, _, value = part.strip().partition("=")
        if key == "t":
            timestamp = value
        elif key == "v1":
            signatures.append(value)
    if timestamp is None or not timestamp.isdigit() or not signatures:
        raise BadSignature("Malformed signature header.")
    if abs((now if now is not None else time.time()) - int(timestamp)) > SIGNATURE_TOLERANCE_SECONDS:
        raise BadSignature("Signature too old.")
    expected = hmac.new(
        secret.encode(), f"{timestamp}.".encode() + payload, hashlib.sha256
    ).hexdigest()
    if not any(hmac.compare_digest(expected, s) for s in signatures):
        raise BadSignature("Signature does not match.")


def _when(seconds: Any) -> datetime.datetime | None:
    if isinstance(seconds, int) and seconds > 0:
        return datetime.datetime.fromtimestamp(seconds, datetime.UTC)
    return None


def _uuid(value: Any) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value))
    except ValueError:
        return None


async def _account_for_customer(db: AsyncSession, customer: Any) -> uuid.UUID | None:
    if not isinstance(customer, str):
        return None
    return (
        await db.execute(
            select(Billing_Customer.account_id).where(Billing_Customer.stripe_customer_id == customer)
        )
    ).scalar_one_or_none()


def _line_price(line: dict) -> str | None:
    # Newer API versions put the price under pricing.price_details; older ones
    # under price.
    pricing = (line.get("pricing") or {}).get("price_details") or {}
    if pricing.get("price"):
        return pricing["price"]
    return (line.get("price") or {}).get("id")


async def _checkout_completed(db: AsyncSession, session: dict) -> None:
    account_id = await _account_for_customer(db, session.get("customer"))
    claimed = _uuid((session.get("metadata") or {}).get("account_id"))
    # The customer row is made before Checkout opens, so it decides who
    # paid; metadata only has to agree with it.
    if account_id is None or (claimed is not None and claimed != account_id):
        log.warning("Checkout %s names no account of this install", session.get("id"))
        return
    if session.get("mode") == "subscription":
        row = await db.get(Billing_Customer, account_id)
        if isinstance(session.get("subscription"), str):
            row.subscription_id = session["subscription"]
        await db.flush()
        return
    if session.get("mode") != "payment" or session.get("payment_status") != "paid":
        return
    size = (session.get("metadata") or {}).get("pack", "")
    if not size.isdigit() or int(size) not in PACKS or not pack_price(int(size)):
        log.warning("Checkout %s paid for an unknown pack %r", session.get("id"), size)
        return
    settings = get_settings()
    await credits.grant(
        db,
        account_id,
        credits.PACK,
        int(size),
        datetime.datetime.now(datetime.UTC) + datetime.timedelta(days=settings.billing_pack_days),
        source_id=f"checkout:{session['id']}",
    )


async def _invoice_paid(db: AsyncSession, invoice: dict) -> None:
    if invoice.get("billing_reason") not in ("subscription_create", "subscription_cycle"):
        return
    account_id = await _account_for_customer(db, invoice.get("customer"))
    if account_id is None:
        log.warning("Invoice %s is for a customer this install doesn't know", invoice.get("id"))
        return
    settings = get_settings()
    lines = (invoice.get("lines") or {}).get("data") or []
    plan_lines = [line for line in lines if _line_price(line) == settings.stripe_price_plan]
    if not plan_lines:
        return
    ends = [_when((line.get("period") or {}).get("end")) for line in plan_lines]
    period_end = max((e for e in ends if e), default=None) or _when(invoice.get("period_end"))
    if period_end is None:
        period_end = datetime.datetime.now(datetime.UTC) + datetime.timedelta(days=31)
    await credits.grant(
        db,
        account_id,
        credits.PLAN,
        settings.billing_monthly_credits,
        period_end + datetime.timedelta(days=settings.billing_rollover_days),
        source_id=f"invoice:{invoice['id']}",
    )


async def _subscription_changed(db: AsyncSession, sub: dict, deleted: bool) -> None:
    account_id = await _account_for_customer(db, sub.get("customer"))
    if account_id is None:
        return
    row = await db.get(Billing_Customer, account_id)
    row.subscription_id = sub.get("id")
    row.subscription_status = "canceled" if deleted else sub.get("status")
    items = (sub.get("items") or {}).get("data") or []
    row.current_period_end = _when(sub.get("current_period_end")) or (
        _when(items[0].get("current_period_end")) if items else None
    )
    await db.flush()


async def handle(db: AsyncSession, event: dict) -> bool:
    """Act on one verified Stripe event. Answers False for an event already
    handled, which changes nothing."""
    event_id = event.get("id")
    kind = event.get("type", "")
    if not isinstance(event_id, str) or not event_id:
        raise ValueError("Event has no id")
    seen = await db.execute(
        insert(Stripe_Event)
        .values(event_id=event_id, type=kind[:64])
        .on_conflict_do_nothing(index_elements=["event_id"])
        .returning(Stripe_Event.event_id)
    )
    if seen.scalar_one_or_none() is None:
        return False
    obj = (event.get("data") or {}).get("object") or {}
    if kind in ("checkout.session.completed", "checkout.session.async_payment_succeeded"):
        await _checkout_completed(db, obj)
    elif kind == "invoice.paid":
        await _invoice_paid(db, obj)
    elif kind in ("customer.subscription.created", "customer.subscription.updated"):
        await _subscription_changed(db, obj, deleted=False)
    elif kind == "customer.subscription.deleted":
        await _subscription_changed(db, obj, deleted=True)
    await db.flush()
    return True
