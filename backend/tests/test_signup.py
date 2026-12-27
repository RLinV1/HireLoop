"""
Signup's email verification (KAN-293): the confirmation email it
asks Supabase for, the same 201 for a taken email, and the undo when the
email can't be sent. Supabase is patched at
`app.routers.auth.get_supabase`, so nothing reaches the real project.
"""

import uuid
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import text
from supabase_auth.errors import AuthApiError

from app.config import get_settings
from app.db import get_session
from app.deps import get_verified_identity
from app.main import app
from app.schemas.auth import VerifiedIdentity

pytestmark = pytest.mark.anyio

BODY = {
    "accountType": "applicant",
    "name": "Sam Lee",
    "email": "sam.signup@example.com",
    "password": "purple-tiger-lamp",
}


class FakeSupabase:
    """Records each call; `taken` makes create_user refuse the email, and
    `resend_error` makes the confirmation email fail."""

    def __init__(self, user_id=None, taken=False, resend_error=None):
        self.user_id, self.taken, self.resend_error = user_id, taken, resend_error
        self.sent: list[dict] = []
        self.created: list[dict] = []
        self.deleted: list[str] = []
        self.auth = SimpleNamespace(
            admin=SimpleNamespace(create_user=self._create, delete_user=self.deleted.append),
            resend=self._resend,
        )

    def _create(self, attributes):
        self.created.append(attributes)
        if self.taken:
            raise AuthApiError("A user with this email address has already been registered", 422, "email_exists")
        return SimpleNamespace(user=SimpleNamespace(id=str(self.user_id)))

    def _resend(self, credentials):
        if self.resend_error:
            raise self.resend_error
        self.sent.append(credentials)


async def _post(body=BODY):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/auth/signup", json=body)


async def _auth_user(database):
    user_id = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": user_id})
        await s.commit()
    return user_id


async def test_a_new_account_is_sent_its_confirmation_email(database, monkeypatch):
    fake = FakeSupabase(user_id=await _auth_user(database))
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    res = await _post()

    assert res.status_code == 201
    assert fake.sent == [{"type": "signup", "email": BODY["email"]}]


async def test_a_taken_email_gets_the_same_answer(monkeypatch):
    fake = FakeSupabase(taken=True)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    res = await _post()

    assert res.status_code == 201
    assert res.json()["email"] == BODY["email"]
    # Sent again in case that account never confirmed.
    assert fake.sent == [{"type": "signup", "email": BODY["email"]}]


async def test_a_taken_email_whose_resend_is_refused_still_gets_201(monkeypatch):
    refused = AuthApiError("Email link is invalid or has expired", 400, "validation_failed")
    fake = FakeSupabase(taken=True, resend_error=refused)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    assert (await _post()).status_code == 201


async def test_an_email_that_cannot_be_sent_undoes_the_account(database, monkeypatch):
    user_id = await _auth_user(database)
    failed = AuthApiError("Error sending confirmation email", 500, "unexpected_failure")
    fake = FakeSupabase(user_id=user_id, resend_error=failed)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    res = await _post()

    assert res.status_code == 502
    assert fake.deleted == [str(user_id)]



async def test_by_default_the_account_is_made_unconfirmed(database, monkeypatch):
    fake = FakeSupabase(user_id=await _auth_user(database))
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    assert (await _post()).status_code == 201
    assert "email_confirm" not in fake.created[0]


# AUTH_AUTOCONFIRM (self-hosting with no email, selfhost/README.md)


async def test_autoconfirm_confirms_the_account_and_sends_no_email(database, monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_autoconfirm", True)
    user_id = await _auth_user(database)
    fake = FakeSupabase(user_id=user_id)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    res = await _post()

    assert res.status_code == 201
    assert res.json()["id"] == str(user_id)
    assert res.json()["confirmation_sent"] is False
    assert fake.created[0]["email_confirm"] is True
    assert fake.sent == []
    assert fake.deleted == []


async def test_an_unproved_email_never_becomes_the_main_admin(monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_autoconfirm", True)
    monkeypatch.setattr(get_settings(), "hireloop_admins", BODY["email"].upper())
    fake = FakeSupabase()
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    assert (await _post()).status_code == 403
    assert fake.created == []


async def test_autoconfirm_still_gives_a_taken_email_the_same_answer(monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_autoconfirm", True)
    fake = FakeSupabase(taken=True)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    res = await _post()

    assert res.status_code == 201
    assert res.json()["email"] == BODY["email"]
    assert res.json()["confirmation_sent"] is False
    assert fake.sent == []


async def test_signup_says_a_confirmation_email_is_coming_whether_or_not_the_email_is_taken(database, monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_autoconfirm", False)
    for fake in (FakeSupabase(user_id=await _auth_user(database)), FakeSupabase(taken=True)):
        monkeypatch.setattr("app.routers.auth.get_supabase", lambda fake=fake: fake)
        res = await _post()
        assert res.status_code == 201
        assert res.json()["confirmation_sent"] is True


async def test_an_empty_turnstile_secret_skips_the_captcha(database, monkeypatch):
    """TURNSTILE_SECRET_KEY= (empty, as the example env files leave it) is no
    CAPTCHA, the same as unset."""
    monkeypatch.setattr(get_settings(), "turnstile_secret_key", "")
    fake = FakeSupabase(user_id=await _auth_user(database))
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    assert (await _post()).status_code == 201


@pytest.mark.parametrize("invited", ["sam.signup@example.com", " SAM.Signup@Example.com , other@example.com", "@example.com"])
async def test_an_invited_email_can_sign_up(database, monkeypatch, invited):
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", invited)
    fake = FakeSupabase(user_id=await _auth_user(database))
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    assert (await _post()).status_code == 201


@pytest.mark.parametrize("invited", ["other@example.com", "@ample.com", "signup@example.com", "@", " , "])
async def test_an_email_that_is_not_invited_makes_no_account(monkeypatch, invited):
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", invited)
    monkeypatch.setattr("app.routers.auth.is_approved", _not_approved)
    fake = FakeSupabase(taken=True)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    res = await _post()

    assert res.status_code == 403
    assert "invite-only" in res.json()["detail"]
    assert fake.created == []
    assert fake.sent == []


async def _not_approved(*_):
    return False


async def test_an_approved_person_can_ask_for_the_confirmation_email_again(database, monkeypatch):
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", "other@example.com")
    async with database() as s:
        await s.execute(
            text("INSERT INTO waitlist_entries (email, reason, status) VALUES (:e, 'Hi', 'approved')"), {"e": BODY["email"]}
        )
        await s.commit()
    fake = FakeSupabase(user_id=await _auth_user(database))
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)

    assert (await _post()).status_code == 201
    again = FakeSupabase(taken=True)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: again)
    assert (await _post()).status_code == 201
    assert len(again.sent) == 1


async def _refused_google_sign_in(monkeypatch, account, delete_error=None):
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", "other@example.com")
    monkeypatch.setattr("app.routers.auth.is_approved", _not_approved)
    identity = VerifiedIdentity(id=uuid.uuid4(), email=BODY["email"], account_type=None, full_name="Sam Lee")
    monkeypatch.setitem(app.dependency_overrides, get_verified_identity, lambda: identity)
    monkeypatch.setitem(app.dependency_overrides, get_session, lambda: None)

    async def load_account(*_):
        return account

    deleted = []

    def delete_user(user_id):
        deleted.append(user_id)
        if delete_error:
            raise delete_error

    fake = SimpleNamespace(auth=SimpleNamespace(admin=SimpleNamespace(delete_user=delete_user)))
    monkeypatch.setattr("app.routers.auth.load_account", load_account)
    monkeypatch.setattr("app.routers.auth.get_supabase", lambda: fake)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/auth/oauth/account-type", json={"accountType": "applicant"})
    assert res.status_code == 403
    return str(identity.id), deleted


async def test_a_google_sign_in_that_is_not_invited_leaves_nothing_behind(monkeypatch):
    user_id, deleted = await _refused_google_sign_in(monkeypatch, account=None)
    assert deleted == [user_id]


async def test_a_refused_sign_in_whose_cleanup_fails_is_still_refused(monkeypatch):
    failed = AuthApiError("Database error", 500, "unexpected_failure")
    user_id, deleted = await _refused_google_sign_in(monkeypatch, account=None, delete_error=failed)
    assert deleted == [user_id]


async def test_an_old_token_never_deletes_an_account_that_exists(monkeypatch):
    _, deleted = await _refused_google_sign_in(monkeypatch, account=object())
    assert deleted == []
