"""
AI credits and Stripe Billing (docs/billing.md), off unless BILLING_ENABLED is
set. Off, GET /billing answers {enabled: false} and every other route 404.

    GET  /billing                  BillingStatus: credits left (plan and
                                   pack), the plan's state, packs on offer,
                                   what each AI action costs
    POST /billing/checkout         {kind: "plan"} or {kind: "pack", credits:
                                   500 | 1000 | 2000} -> {url}: a Stripe
                                   Checkout page. 503 when Stripe isn't set
                                   up (no key, a live key without
                                   STRIPE_ALLOW_LIVE, no price) or can't be
                                   reached.
    POST /billing/portal           {url}: the Stripe Customer Portal (cancel,
                                   card, invoices). 404 before any checkout.
    POST /billing/stripe-webhook   Stripe's events. No account token: the
                                   Stripe-Signature header is checked against
                                   STRIPE_WEBHOOK_SECRET instead; 400 if it
                                   doesn't match. Credits come only from here.
"""

import json

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.deps import get_current_account
from app.models.billing import Billing_Customer
from app.schemas.auth import AuthenticatedAccount
from app.schemas.billing import (
    BillingStatus,
    CheckoutRequest,
    Costs,
    Pack,
    Plan,
    RedirectURL,
)
from app.services import credits, stripe_billing

router = APIRouter(prefix="/billing", tags=["billing"])

# Stripe's events are a few KB; refuse anything far larger before reading it.
MAX_EVENT_BYTES = 512 * 1024


def _require_enabled() -> None:
    if not get_settings().billing_enabled:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Billing is off on this install.")


def _unavailable(err: stripe_billing.StripeError) -> HTTPException:
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, f"Billing isn't available right now. {err}")


@router.get("", response_model=BillingStatus)
async def billing_status(
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> BillingStatus:
    settings = get_settings()
    if not settings.billing_enabled:
        return BillingStatus(enabled=False)
    left = await credits.balance(db, account.id)
    customer = await db.get(Billing_Customer, account.id)
    return BillingStatus(
        enabled=True,
        plan_credits=left.plan,
        pack_credits=left.pack,
        total_credits=left.total,
        plan=Plan(
            status=customer.subscription_status if customer else None,
            renews_at=customer.current_period_end if customer else None,
            monthly_credits=settings.billing_monthly_credits,
        ),
        packs=[
            Pack(credits=size, available=stripe_billing.pack_price(size) is not None)
            for size in stripe_billing.PACKS
        ],
        costs=Costs(**{action.value: credits.cost(action) for action in credits.Action}),
    )


@router.post("/checkout", response_model=RedirectURL)
async def checkout(
    body: CheckoutRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> RedirectURL:
    _require_enabled()
    if body.kind == "pack" and body.credits is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Pick a pack size.")
    try:
        url = await stripe_billing.checkout_url(
            db, account.id, account.email, body.credits if body.kind == "pack" else None
        )
    except stripe_billing.StripeError as err:
        raise _unavailable(err) from err
    # The customer row made on first checkout.
    await db.commit()
    return RedirectURL(url=url)


@router.post("/portal", response_model=RedirectURL)
async def portal(
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> RedirectURL:
    _require_enabled()
    try:
        url = await stripe_billing.portal_url(db, account.id)
    except stripe_billing.StripeError as err:
        raise _unavailable(err) from err
    if url is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "There's no billing account yet.")
    return RedirectURL(url=url)


@router.post("/stripe-webhook", status_code=status.HTTP_200_OK)
async def stripe_webhook(request: Request, db: AsyncSession = Depends(get_session)) -> dict:
    _require_enabled()
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_EVENT_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Event too large.")
    payload = await request.body()
    if len(payload) > MAX_EVENT_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Event too large.")
    try:
        stripe_billing.verify(
            payload, request.headers.get("stripe-signature"), get_settings().stripe_webhook_secret
        )
    except stripe_billing.BadSignature as err:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bad signature.") from err
    try:
        event = json.loads(payload)
        handled = await stripe_billing.handle(db, event)
    except (ValueError, AttributeError, TypeError) as err:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Not a Stripe event.") from err
    await db.commit()
    return {"received": True, "duplicate": not handled}
