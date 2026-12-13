"""
AI credits and Stripe Billing (docs/billing.md, services/credits.py,
services/stripe_billing.py, routers/billing.py). Nothing here reaches Stripe:
HTTP goes to a MockTransport, and webhook events are signed with a test
secret. Database tests use the `database` fixture (tests/conftest.py).
"""

import datetime
import hashlib
import hmac
import json
import time
import uuid

import httpx
import pytest
from sqlalchemy import select, text

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.models.billing import Billing_Customer, Credit_Grant, Credit_Spend
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import credits, stripe_billing

pytestmark = pytest.mark.anyio

SECRET = "whsec_test_secret"
NOW = datetime.datetime.now(datetime.UTC)


def _sign(payload: bytes, secret: str = SECRET, at: int | None = None) -> str:
    at = int(time.time()) if at is None else at
    mac = hmac.new(secret.encode(), f"{at}.".encode() + payload, hashlib.sha256).hexdigest()
    return f"t={at},v1={mac}"


@pytest.fixture
def billing_on(monkeypatch):
    settings = get_settings()
    for name, value in {
        "billing_enabled": True,
        "stripe_secret_key": "sk_test_123",
        "stripe_allow_live": False,
        "stripe_webhook_secret": SECRET,
        "stripe_price_plan": "price_plan",
        "stripe_price_pack_500": "price_500",
        "stripe_price_pack_1000": "price_1000",
        "stripe_price_pack_2000": "",
    }.items():
        monkeypatch.setattr(settings, name, value)
    return settings


@pytest.fixture
def stripe(monkeypatch):
    """A fake Stripe API. Records each request; answers customers, Checkout
    and Portal sessions."""
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        path = request.url.path
        if path.endswith("/customers"):
            return httpx.Response(200, json={"id": f"cus_{len(seen)}"})
        if path.endswith("/checkout/sessions"):
            return httpx.Response(200, json={"id": "cs_1", "url": "https://checkout.stripe.com/c/pay/cs_1"})
        if path.endswith("/billing_portal/sessions"):
            return httpx.Response(200, json={"id": "bps_1", "url": "https://billing.stripe.com/p/session/1"})
        return httpx.Response(404, json={"error": {"message": "No such route"}})

    monkeypatch.setattr(
        stripe_billing, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )
    return seen


async def _account(database) -> uuid.UUID:
    account_id = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": account_id})
        await s.commit()
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=account_id, email="sam@example.com", full_name="Sam Lee",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )
    return account_id


@pytest.fixture
def signed_in():
    yield
    app.dependency_overrides.pop(get_current_account, None)


def _api() -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


async def _grant(database, account_id, bucket, amount, days, source=None):
    async with database() as s:
        await credits.grant(
            s, account_id, bucket, amount, NOW + datetime.timedelta(days=days), source
        )
        await s.commit()


# ---------------------------------------------------------------- pure


def test_a_good_signature_passes():
    body = b'{"id":"evt_1"}'
    stripe_billing.verify(body, _sign(body), SECRET)


@pytest.mark.parametrize(
    "header",
    [
        None,
        "",
        "t=abc,v1=00",
        "v1=00",
        _sign(b'{"id":"evt_1"}', secret="whsec_other"),
        _sign(b'{"id":"evt_1"}', at=int(time.time()) - 301),
        _sign(b'{"id":"evt_2"}'),
    ],
    # Fixed ids: the signed headers hold the time, and pytest-xdist workers
    # must collect the same test names.
    ids=["none", "empty", "bad-time", "no-time", "other-secret", "too-old", "other-body"],
)
def test_a_bad_signature_is_refused(header):
    with pytest.raises(stripe_billing.BadSignature):
        stripe_billing.verify(b'{"id":"evt_1"}', header, SECRET)


def test_no_secret_refuses_every_signature():
    body = b"{}"
    with pytest.raises(stripe_billing.BadSignature):
        stripe_billing.verify(body, _sign(body, secret=""), "")


def test_a_live_key_needs_permission(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "stripe_secret_key", "sk_live_abc")
    monkeypatch.setattr(settings, "stripe_allow_live", False)
    assert "STRIPE_ALLOW_LIVE" in stripe_billing.key_problem(settings)
    monkeypatch.setattr(settings, "stripe_allow_live", True)
    assert stripe_billing.key_problem(settings) is None
    monkeypatch.setattr(settings, "stripe_secret_key", "")
    assert stripe_billing.key_problem(settings) is not None


# ---------------------------------------------------------------- credits


async def test_spending_is_off_by_default(database):
    account_id = await _account(database)
    app.dependency_overrides.pop(get_current_account, None)
    assert get_settings().billing_enabled is False
    async with database() as s:
        assert await credits.spend(s, account_id, credits.Action.TAILOR) is None


async def test_plan_credits_go_before_pack_and_never_below_zero(database, billing_on, signed_in):
    account_id = await _account(database)
    await _grant(database, account_id, credits.PACK, 500, 365, "pack")
    await _grant(database, account_id, credits.PLAN, 3, 30, "plan")
    async with database() as s:
        spent = await credits.spend(s, account_id, credits.Action.TAILOR)
        await s.commit()
    assert spent is not None
    async with database() as s:
        left = await credits.balance(s, account_id)
        assert (left.plan, left.pack) == (0, 498)
        record = await s.get(Credit_Spend, spent)
        assert record.credits == 5 and sorted(record.taken.values()) == [2, 3]

    # 498 credits: 99 more tailors, then the 100th is refused whole.
    async with database() as s:
        for _ in range(99):
            assert await credits.spend(s, account_id, credits.Action.TAILOR) is not None
        assert await credits.spend(s, account_id, credits.Action.TAILOR) is None
        await s.commit()
    async with database() as s:
        assert (await credits.balance(s, account_id)).total == 3


async def test_expired_credits_count_for_nothing(database, billing_on, signed_in):
    account_id = await _account(database)
    await _grant(database, account_id, credits.PLAN, 500, -1, "old")
    async with database() as s:
        assert (await credits.balance(s, account_id)).total == 0
        assert await credits.spend(s, account_id, credits.Action.FORM_ANSWER) is None


async def test_a_refund_puts_credits_back_once(database, billing_on, signed_in):
    account_id = await _account(database)
    await _grant(database, account_id, credits.PLAN, 10, 30, "plan")
    async with database() as s:
        spent = await credits.spend(s, account_id, credits.Action.TAILOR)
        await s.commit()
        await credits.refund(s, spent)
        await credits.refund(s, spent)
        await s.commit()
    async with database() as s:
        assert (await credits.balance(s, account_id)).total == 10


async def test_a_grant_from_the_same_source_counts_once(database, billing_on, signed_in):
    account_id = await _account(database)
    await _grant(database, account_id, credits.PACK, 500, 365, "checkout:cs_1")
    await _grant(database, account_id, credits.PACK, 500, 365, "checkout:cs_1")
    async with database() as s:
        assert (await credits.balance(s, account_id)).pack == 500


# ---------------------------------------------------------------- routes


async def test_billing_off_answers_disabled_and_404(database, signed_in):
    await _account(database)
    async with _api() as api:
        assert (await api.get("/billing")).json() == {
            "enabled": False, "plan_credits": 0, "pack_credits": 0, "total_credits": 0,
            "plan": None, "packs": [], "costs": None,
        }
        assert (await api.post("/billing/checkout", json={"kind": "plan"})).status_code == 404
        assert (await api.post("/billing/portal")).status_code == 404
        assert (await api.post("/billing/stripe-webhook", content=b"{}")).status_code == 404


async def test_checkout_makes_one_customer_and_opens_stripe(database, billing_on, stripe, signed_in):
    account_id = await _account(database)
    async with _api() as api:
        plan = await api.post("/billing/checkout", json={"kind": "plan"})
        pack = await api.post("/billing/checkout", json={"kind": "pack", "credits": 500})
        missing = await api.post("/billing/checkout", json={"kind": "pack", "credits": 2000})
        no_size = await api.post("/billing/checkout", json={"kind": "pack"})
    assert plan.status_code == 200 and plan.json()["url"].startswith("https://checkout.stripe.com/")
    assert pack.status_code == 200
    assert missing.status_code == 503
    assert no_size.status_code == 422
    paths = [r.url.path for r in stripe]
    assert paths.count("/v1/customers") == 1
    forms = [dict(httpx.QueryParams(r.content.decode())) for r in stripe if r.url.path.endswith("/checkout/sessions")]
    assert forms[0]["mode"] == "subscription" and forms[0]["line_items[0][price]"] == "price_plan"
    assert forms[1]["mode"] == "payment" and forms[1]["metadata[pack]"] == "500"
    assert all(f["customer"] == "cus_1" and f["metadata[account_id]"] == str(account_id) for f in forms)
    assert stripe[0].headers["authorization"] == "Bearer sk_test_123"


async def test_a_live_key_without_permission_reaches_nothing(database, billing_on, stripe, signed_in, monkeypatch):
    await _account(database)
    monkeypatch.setattr(get_settings(), "stripe_secret_key", "sk_live_abc")
    async with _api() as api:
        res = await api.post("/billing/checkout", json={"kind": "plan"})
    assert res.status_code == 503
    assert stripe == []


async def test_portal_needs_a_checkout_first(database, billing_on, stripe, signed_in):
    await _account(database)
    async with _api() as api:
        assert (await api.post("/billing/portal")).status_code == 404
        await api.post("/billing/checkout", json={"kind": "plan"})
        res = await api.post("/billing/portal")
    assert res.status_code == 200 and res.json()["url"].startswith("https://billing.stripe.com/")


async def _send(api, event: dict, header: str | None = None):
    body = json.dumps(event).encode()
    return await api.post(
        "/billing/stripe-webhook",
        content=body,
        headers={"stripe-signature": header if header is not None else _sign(body)},
    )


async def _customer(database, account_id, customer="cus_9"):
    async with database() as s:
        s.add(Billing_Customer(account_id=account_id, stripe_customer_id=customer))
        await s.commit()


async def test_a_paid_pack_grants_its_credits_once(database, billing_on, signed_in):
    account_id = await _account(database)
    await _customer(database, account_id)
    event = {
        "id": "evt_pack", "type": "checkout.session.completed",
        "data": {"object": {
            "id": "cs_9", "customer": "cus_9", "mode": "payment", "payment_status": "paid",
            "metadata": {"account_id": str(account_id), "pack": "1000"},
        }},
    }
    async with _api() as api:
        first = await _send(api, event)
        again = await _send(api, event)
        status = (await api.get("/billing")).json()
    assert first.status_code == 200 and first.json()["duplicate"] is False
    assert again.status_code == 200 and again.json()["duplicate"] is True
    assert status["pack_credits"] == 1000 and status["total_credits"] == 1000
    async with database() as s:
        grant = (await s.execute(select(Credit_Grant))).scalar_one()
        assert grant.expires_at > NOW + datetime.timedelta(days=360)


async def test_a_session_for_someone_else_grants_nothing(database, billing_on, signed_in):
    account_id = await _account(database)
    await _customer(database, account_id)
    event = {
        "id": "evt_x", "type": "checkout.session.completed",
        "data": {"object": {
            "id": "cs_x", "customer": "cus_9", "mode": "payment", "payment_status": "paid",
            "metadata": {"account_id": str(uuid.uuid4()), "pack": "500"},
        }},
    }
    async with _api() as api:
        assert (await _send(api, event)).status_code == 200
        assert (await api.get("/billing")).json()["total_credits"] == 0


async def test_a_paid_plan_month_grants_500_kept_a_month_past_the_period(database, billing_on, signed_in):
    account_id = await _account(database)
    await _customer(database, account_id)
    period_end = int((NOW + datetime.timedelta(days=30)).timestamp())
    event = {
        "id": "evt_inv", "type": "invoice.paid",
        "data": {"object": {
            "id": "in_1", "customer": "cus_9", "billing_reason": "subscription_cycle",
            "lines": {"data": [{"period": {"end": period_end}, "pricing": {"price_details": {"price": "price_plan"}}}]},
        }},
    }
    other = {**event, "id": "evt_other", "data": {"object": {
        **event["data"]["object"], "id": "in_2",
        "lines": {"data": [{"period": {"end": period_end}, "price": {"id": "price_someone_else"}}]},
    }}}
    async with _api() as api:
        assert (await _send(api, event)).status_code == 200
        assert (await _send(api, other)).status_code == 200
        assert (await api.get("/billing")).json()["plan_credits"] == 500
    async with database() as s:
        grant = (await s.execute(select(Credit_Grant))).scalar_one()
        assert grant.expires_at == datetime.datetime.fromtimestamp(period_end, datetime.UTC) + datetime.timedelta(days=31)


async def test_subscription_state_follows_stripe(database, billing_on, signed_in):
    account_id = await _account(database)
    await _customer(database, account_id)
    renews = int((NOW + datetime.timedelta(days=30)).timestamp())
    updated = {
        "id": "evt_sub", "type": "customer.subscription.updated",
        "data": {"object": {"id": "sub_1", "customer": "cus_9", "status": "active",
                            "items": {"data": [{"current_period_end": renews}]}}},
    }
    deleted = {
        "id": "evt_del", "type": "customer.subscription.deleted",
        "data": {"object": {"id": "sub_1", "customer": "cus_9", "status": "canceled"}},
    }
    async with _api() as api:
        await _send(api, updated)
        plan = (await api.get("/billing")).json()["plan"]
        assert plan["status"] == "active" and plan["renews_at"] is not None
        await _send(api, deleted)
        assert (await api.get("/billing")).json()["plan"]["status"] == "canceled"


async def test_an_unsigned_event_changes_nothing(database, billing_on, signed_in):
    account_id = await _account(database)
    await _customer(database, account_id)
    event = {
        "id": "evt_forged", "type": "checkout.session.completed",
        "data": {"object": {"id": "cs_f", "customer": "cus_9", "mode": "payment",
                            "payment_status": "paid", "metadata": {"pack": "1000"}}},
    }
    async with _api() as api:
        assert (await _send(api, event, header="t=1,v1=00")).status_code == 400
        assert (await _send(api, event, header="")).status_code == 400
        assert (await api.get("/billing")).json()["total_credits"] == 0
