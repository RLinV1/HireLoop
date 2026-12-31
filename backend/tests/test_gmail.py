"""
Gmail notifications (services/gmail.py, routers/gmail.py). Nothing here
reaches Google: SMTP is swapped for a recorder and HTTP for a MockTransport.
Route tests use the `database` fixture (real Postgres, tests/conftest.py).
"""

import asyncio
import base64
import email
import json
import uuid

import httpx
import jwt
import pytest
from cryptography.fernet import Fernet
from sqlalchemy import text

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.models.gmail_connection import GmailConnection
from app.routers import auto_apply as auto_apply_router
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.gmail import NotifyRequest
from app.services import gmail

pytestmark = pytest.mark.anyio

PASSWORD = "abcd efgh ijkl mnop"


@pytest.fixture
def key(monkeypatch):
    value = Fernet.generate_key().decode()
    monkeypatch.setattr(get_settings(), "gmail_encryption_key", value)
    return value


@pytest.fixture
def oauth(monkeypatch, key):
    monkeypatch.setattr(get_settings(), "google_oauth_client_id", "client-id")
    monkeypatch.setattr(get_settings(), "google_oauth_client_secret", "client-secret")


@pytest.fixture
def smtp(monkeypatch):
    """Records every SMTP login and message instead of reaching Gmail."""
    calls: list[dict] = []

    def fake(address, password, msg):
        calls.append({"address": address, "password": password, "msg": msg})
        if password == "wrongwrongwrongw":
            raise gmail.GmailRefused("Gmail refused the sign-in.")

    monkeypatch.setattr(gmail, "_smtp_send", fake)
    return calls


@pytest.fixture
def google(monkeypatch):
    """A fake Google: token endpoint, Gmail send and revoke."""
    seen: list[httpx.Request] = []
    id_token = jwt.encode({"email": "Sam@Gmail.com", "email_verified": True, "aud": "client-id", "iss": "https://accounts.google.com"}, "a-test-key-long-enough-for-hs256-x", algorithm="HS256")

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.url == gmail.GOOGLE_TOKEN_URL:
            form = dict(x.split("=", 1) for x in request.content.decode().split("&"))
            if form["grant_type"] == "authorization_code":
                return httpx.Response(200, json={
                    "access_token": "at", "refresh_token": "rt-secret", "id_token": id_token,
                    "scope": "openid email https://www.googleapis.com/auth/gmail.send",
                })
            return httpx.Response(200, json={"access_token": "at2"})
        if request.url == gmail.GMAIL_SEND_URL:
            return httpx.Response(200, json={"id": "m1"})
        if request.url == gmail.GOOGLE_REVOKE_URL:
            return httpx.Response(200)
        return httpx.Response(404)

    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    return seen


# ---------------------------------------------------------------- pure


def test_secret_round_trip_is_not_plain_text(key):
    token = gmail.encrypt("my-app-password")
    assert "my-app-password" not in token
    assert gmail.decrypt(token) == "my-app-password"


def test_no_key_refuses(monkeypatch):
    monkeypatch.setattr(get_settings(), "gmail_encryption_key", "")
    with pytest.raises(gmail.GmailNotConfigured):
        gmail.encrypt("x")


def test_a_changed_key_asks_to_connect_again(monkeypatch, key):
    token = gmail.encrypt("secret")
    monkeypatch.setattr(get_settings(), "gmail_encryption_key", Fernet.generate_key().decode())
    with pytest.raises(gmail.GmailRefused, match="Connect Gmail again"):
        gmail.decrypt(token)


def test_notice_names_the_job():
    n = gmail.build_notice("needs_input", title="Data Intern", company="Acme", link="http://localhost:3000/applications")
    assert n.subject == "HireLoop: Needs your input: Data Intern at Acme"
    assert "http://localhost:3000/applications" in n.body
    assert "Link goes to: localhost:3000" in n.body


@pytest.mark.parametrize(
    "link",
    [
        "https://good.com@evil.com/x",
        "https://user:pw@example.com/",
        "ftp://example.com/",
        "javascript:alert(1)",
        "https:///nohost",
        "https://example.com/a\nBcc: x@example.com",
        "https://example.com/a\x00b",
        "https://example.com/a b",
        "https://example.com/" + "a" * 2040,
        "https://exämple.com/",
        "https://example.com:notaport/",
    ],
)
def test_notify_refuses_an_unsafe_link(link):
    with pytest.raises(ValueError):
        NotifyRequest(kind="error", link=link)


def test_notify_takes_a_plain_link_and_shows_its_host():
    link = "https://boards.example.com:8443/jobs/1?a=b#c"
    assert NotifyRequest(kind="error", link=link).link == link
    assert NotifyRequest(kind="error", link="https://example.com/" + "a" * (2048 - 20)).link
    assert "Link goes to: boards.example.com:8443" in gmail.build_notice("error", link=link).body


def test_a_line_break_in_a_title_adds_no_header():
    n = gmail.build_notice("submitted", title="Intern\r\nBcc: someone@example.com")
    assert "\n" not in n.subject and "\r" not in n.subject


def test_state_round_trip_and_tamper(oauth):
    applicant = uuid.uuid4()
    url = gmail.oauth_url(applicant)
    assert "gmail.send" in url and "access_type=offline" in url
    state = httpx.URL(url).params["state"]
    assert gmail.read_state(state) == applicant
    forged = jwt.encode({"sub": str(uuid.uuid4()), "purpose": "gmail", "exp": 9999999999}, "a-guessed-key-long-enough-for-hs256", algorithm="HS256")
    with pytest.raises(gmail.GmailRefused):
        gmail.read_state(forged)


def test_oauth_needs_a_client(key):
    assert not gmail.oauth_available()
    with pytest.raises(gmail.GmailNotConfigured):
        gmail.oauth_url(uuid.uuid4())


# ---------------------------------------------------------------- routes


async def _seed(database) -> uuid.UUID:
    applicant_id = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam')"),
            {"id": applicant_id, "email": f"{applicant_id}@example.com"},
        )
        await s.commit()
    return applicant_id


def _client(applicant_id: uuid.UUID) -> httpx.AsyncClient:
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


@pytest.fixture(autouse=True)
def _clear_overrides():
    yield
    app.dependency_overrides.clear()


async def test_app_password_is_checked_stored_encrypted_and_never_answered(database, key, smtp):
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        assert (await c.get(f"/applicants/{applicant_id}/gmail")).json()["connected"] is False
        r = await c.put(
            f"/applicants/{applicant_id}/gmail/app-password",
            json={"address": "Sam@Gmail.com", "app_password": PASSWORD},
        )
        assert r.status_code == 200, r.text
        assert "abcdefghijklmnop" not in r.text
        assert r.json() | {"last_sent_at": None} == r.json()
        assert r.json()["address"] == "sam@gmail.com" and r.json()["method"] == "smtp"
        assert (await c.get(f"/applicants/{applicant_id}/gmail")).text.find("abcd") == -1
    # The login was checked with the spaces removed, and nothing was sent.
    assert smtp == [{"address": "sam@gmail.com", "password": "abcdefghijklmnop", "msg": None}]
    async with database() as s:
        row = await s.get(GmailConnection, applicant_id)
        assert "abcdefghijklmnop" not in row.secret
        assert gmail.decrypt(row.secret) == "abcdefghijklmnop"


async def test_a_refused_login_stores_nothing(database, key, smtp):
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        r = await c.put(
            f"/applicants/{applicant_id}/gmail/app-password",
            json={"address": "sam@gmail.com", "app_password": "wrongwrongwrongw"},
        )
    assert r.status_code == 400
    async with database() as s:
        assert await s.get(GmailConnection, applicant_id) is None


async def test_repeated_refused_logins_answer_429(database, key, smtp, monkeypatch):
    from app.routers import gmail as routes
    monkeypatch.setattr(routes.failed_app_passwords, "limit", 2)
    applicant_id = await _seed(database)
    url = f"/applicants/{applicant_id}/gmail/app-password"
    wrong = {"address": "sam@gmail.com", "app_password": "wrongwrongwrongw"}
    async with _client(applicant_id) as c:
        assert (await c.put(url, json=wrong)).status_code == 400
        assert (await c.put(url, json=wrong)).status_code == 400
        blocked = await c.put(url, json=wrong)
        assert blocked.status_code == 429 and int(blocked.headers["Retry-After"]) > 0
    assert len(smtp) == 2  # the third never reached Gmail


async def test_app_passwords_tried_at_once_cannot_all_pass_the_brake(database, key, monkeypatch):
    from app.routers import gmail as routes
    monkeypatch.setattr(routes.failed_app_passwords, "limit", 2)
    tried = 0
    held = asyncio.Event()

    async def slow(address, password):
        nonlocal tried
        tried += 1
        await held.wait()
        raise gmail.GmailRefused("Gmail refused the sign-in.")

    monkeypatch.setattr(gmail, "check_app_password", slow)
    applicant_id = await _seed(database)
    url = f"/applicants/{applicant_id}/gmail/app-password"
    wrong = {"address": "sam@gmail.com", "app_password": "wrongwrongwrongw"}
    async with _client(applicant_id) as c:
        tries = [asyncio.create_task(c.put(url, json=wrong)) for _ in range(5)]
        await asyncio.sleep(1)
        held.set()
        codes = sorted(r.status_code for r in await asyncio.gather(*tries))
    assert codes == [400, 400, 429, 429, 429]
    assert tried == 2


async def test_an_app_password_with_no_key_counts_no_refusal(database, smtp, monkeypatch):
    from app.routers import gmail as routes
    monkeypatch.setattr(routes.failed_app_passwords, "limit", 1)
    monkeypatch.setattr(get_settings(), "gmail_encryption_key", "")
    applicant_id = await _seed(database)
    url = f"/applicants/{applicant_id}/gmail/app-password"
    async with _client(applicant_id) as c:
        assert (await c.put(url, json={"address": "sam@gmail.com", "app_password": PASSWORD})).status_code == 503
    async with database() as s:
        assert await s.scalar(text("SELECT count(*) FROM limited_tries")) == 0


async def test_no_key_answers_503(database, smtp, monkeypatch):
    monkeypatch.setattr(get_settings(), "gmail_encryption_key", "")
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        r = await c.put(
            f"/applicants/{applicant_id}/gmail/app-password",
            json={"address": "sam@gmail.com", "app_password": PASSWORD},
        )
    assert r.status_code == 503 and "GMAIL_ENCRYPTION_KEY" in r.json()["detail"]
    assert smtp == []


async def test_another_applicant_is_refused(database, key, smtp):
    applicant_id = await _seed(database)
    other = await _seed(database)
    async with _client(applicant_id) as c:
        assert (await c.get(f"/applicants/{other}/gmail")).status_code == 403


async def test_prefs_test_email_and_notify(database, key, smtp):
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        await c.put(f"/applicants/{applicant_id}/gmail/app-password", json={"address": "sam@gmail.com", "app_password": PASSWORD})
        r = await c.post(f"/applicants/{applicant_id}/gmail/test")
        assert r.json() == {"sent": True, "error": None}
        msg = smtp[-1]["msg"]
        assert msg["To"] == "sam@gmail.com" and msg["Subject"] == "HireLoop: HireLoop test email"

        r = await c.patch(f"/applicants/{applicant_id}/gmail", json={"notify_submitted": False})
        assert r.json()["notify_submitted"] is False and r.json()["last_sent_at"]
        r = await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "submitted", "title": "Intern"})
        assert r.json()["sent"] is False
        r = await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "error", "title": "Intern", "company": "Acme"})
        assert r.json()["sent"] is True
        assert smtp[-1]["msg"]["Subject"] == "HireLoop: Application problem: Intern at Acme"
        bad = await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "error", "link": "javascript:alert(1)"})
        assert bad.status_code == 422
        bad = await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "error", "link": "https://a.com@evil.com/"})
        assert bad.status_code == 422

        assert (await c.delete(f"/applicants/{applicant_id}/gmail")).status_code == 204
        assert (await c.get(f"/applicants/{applicant_id}/gmail")).json()["connected"] is False
        r = await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "error"})
        assert r.json()["sent"] is False


async def test_notify_stops_at_the_daily_cap(database, key, smtp, monkeypatch):
    """A stolen extension token can't make the applicant's own Gmail send
    without end (docs/audit-2026-12-13.md): past the cap, /notify answers
    sent false, as for any other reason it didn't send."""
    monkeypatch.setattr(get_settings(), "gmail_notice_daily_cap", 2)
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        await c.put(f"/applicants/{applicant_id}/gmail/app-password", json={"address": "sam@gmail.com", "app_password": PASSWORD})
        sent = [
            (await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "error", "title": "Intern"})).json()["sent"]
            for _ in range(3)
        ]
    assert sent == [True, True, False]


async def test_finish_and_fill_emails_take_from_the_same_cap(database, key, smtp, monkeypatch):
    """Fault (2026-12-31 audit): only /notify took the daily cap, so a loop on
    finish failed or fill sent without end from the applicant's own Gmail.
    gmail.notify takes it on that path; /notify, which took it already, does not twice."""
    monkeypatch.setattr(get_settings(), "gmail_notice_daily_cap", 2)
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        await c.put(f"/applicants/{applicant_id}/gmail/app-password", json={"address": "sam@gmail.com", "app_password": PASSWORD})
        assert (await c.post(f"/applicants/{applicant_id}/gmail/notify", json={"kind": "error"})).json()["sent"] is True
    sent = [await gmail.notify(applicant_id, gmail.build_notice("error")) for _ in range(2)]
    assert sent == [True, False]
    async with database() as s:
        assert await s.scalar(text("SELECT sum(count) FROM daily_counts WHERE kind = 'gmail_notice'")) == 2


async def test_a_failed_send_is_recorded_not_raised(database, key, monkeypatch, smtp):
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        await c.put(f"/applicants/{applicant_id}/gmail/app-password", json={"address": "sam@gmail.com", "app_password": PASSWORD})

    def boom(address, password, msg):
        raise gmail.GmailRefused("Gmail could not be reached (TimeoutError).")

    monkeypatch.setattr(gmail, "_smtp_send", boom)
    assert await gmail.notify(applicant_id, gmail.build_notice("error")) is False
    async with _client(applicant_id) as c:
        body = (await c.get(f"/applicants/{applicant_id}/gmail")).json()
    assert body["last_error"] == "Gmail could not be reached (TimeoutError)."


async def test_oauth_connect_sends_through_the_gmail_api_and_revokes_on_disconnect(database, oauth, google):
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        url = (await c.get(f"/applicants/{applicant_id}/gmail/oauth/start")).json()["url"]
        state = httpx.URL(url).params["state"]
        r = await c.post(f"/applicants/{applicant_id}/gmail/oauth/complete", json={"state": state, "code": "the-code"})
        assert r.status_code == 204
        status_ = (await c.get(f"/applicants/{applicant_id}/gmail")).json()
        assert status_["method"] == "oauth" and status_["address"] == "sam@gmail.com"
        assert "rt-secret" not in json.dumps(status_)

        assert (await c.post(f"/applicants/{applicant_id}/gmail/test")).json()["sent"] is True
        send = next(r for r in google if r.url == gmail.GMAIL_SEND_URL)
        assert send.headers["authorization"] == "Bearer at2"
        raw = base64.urlsafe_b64decode(json.loads(send.content)["raw"])
        assert email.message_from_bytes(raw)["To"] == "sam@gmail.com"

        await c.delete(f"/applicants/{applicant_id}/gmail")
    assert any(r.url == gmail.GOOGLE_REVOKE_URL and b"rt-secret" in r.content for r in google)
    async with database() as s:
        assert await s.get(GmailConnection, applicant_id) is None


async def test_oauth_callback_hands_the_browser_to_the_web_app(oauth):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        r = await c.get("/gmail/oauth/callback", params={"state": "s", "code": "c"})
    assert r.status_code == 303
    loc = httpx.URL(r.headers["location"])
    assert loc.path == "/settings/notifications/gmail-finish"
    assert loc.params["state"] == "s" and loc.params["code"] == "c"


async def test_oauth_complete_refuses_a_bad_state(database, oauth, google):
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        r = await c.post(f"/applicants/{applicant_id}/gmail/oauth/complete", json={"state": "nope", "code": "x"})
    assert r.status_code == 400
    assert google == []


async def test_oauth_complete_refuses_another_applicants_state(database, oauth, google):
    """Login CSRF: a victim's session finishing the attacker's consent link."""
    attacker, victim = await _seed(database), await _seed(database)
    state = httpx.URL(gmail.oauth_url(attacker)).params["state"]
    async with _client(victim) as c:
        r = await c.post(f"/applicants/{victim}/gmail/oauth/complete", json={"state": state, "code": "x"})
        assert r.status_code == 400 and "another account" in r.json()["detail"]
        assert (await c.get(f"/applicants/{victim}/gmail")).json()["connected"] is False
    assert google == []
    async with database() as s:
        assert await s.get(GmailConnection, attacker) is None


async def _callback(database, handler, monkeypatch, expect_in_url="gmail=error"):
    applicant_id = await _seed(database)
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    state = httpx.URL(gmail.oauth_url(applicant_id)).params["state"]
    async with _client(applicant_id) as c:
        r = await c.post(f"/applicants/{applicant_id}/gmail/oauth/complete", json={"state": state, "code": "x"})
    assert r.status_code == 400
    return r.json()["detail"]


def _token_reply(**claims):
    base = {"email": "a@gmail.com", "email_verified": True, "aud": "client-id", "iss": "https://accounts.google.com"}
    tok = jwt.encode({**base, **claims}, "a-test-key-long-enough-for-hs256-x", algorithm="HS256")
    return httpx.Response(200, json={"refresh_token": "rt", "id_token": tok, "scope": "gmail.send"})


async def test_callback_survives_a_network_error(database, oauth, monkeypatch):
    def boom(request):
        raise httpx.ConnectError("secret-host down")

    loc = await _callback(database, boom, monkeypatch)
    assert "secret-host" not in loc


async def test_callback_survives_a_non_json_reply(database, oauth, monkeypatch):
    await _callback(database, lambda r: httpx.Response(200, text="<html>oops</html>"), monkeypatch)


async def test_callback_survives_a_malformed_id_token(database, oauth, monkeypatch):
    reply = httpx.Response(200, json={"refresh_token": "rt", "id_token": "not-a-jwt", "scope": "gmail.send"})
    await _callback(database, lambda r: reply, monkeypatch)


async def test_callback_survives_an_unexpected_error(database, oauth, monkeypatch):
    async def boom(code):
        raise RuntimeError("secret detail")

    monkeypatch.setattr(gmail, "exchange_code", boom)
    loc = await _callback(database, lambda r: httpx.Response(404), monkeypatch)
    assert "secret" not in loc


@pytest.mark.parametrize("claims", [{"aud": "someone-else"}, {"iss": "https://evil.example"}, {"aud": None}])
async def test_id_token_must_be_for_us_from_google(database, oauth, monkeypatch, claims):
    await _callback(database, lambda r: _token_reply(**claims), monkeypatch)


async def test_id_token_accepts_the_bare_google_issuer(oauth, monkeypatch):
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(lambda r: _token_reply(iss="accounts.google.com"))))
    assert await gmail.exchange_code("x") == ("rt", "a@gmail.com")


async def test_refresh_without_an_access_token_is_refused(oauth, monkeypatch):
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={}))))
    with pytest.raises(gmail.GmailRefused):
        await gmail._access_token("rt")


def test_state_lives_five_minutes():
    assert gmail.STATE_MINUTES == 5


async def test_finish_and_fill_schedule_the_right_notices(database, monkeypatch):
    applicant_id, job_id = await _seed(database), uuid.uuid4()
    sent: list[tuple] = []

    async def record(*args, **kwargs):
        sent.append(args)

    async def finish(db, a, j, outcome, state=None):
        return {"submitted": "applied", "failed": "needs_you"}.get(outcome, "skipped")

    # Read before each failure and each fill: a first failure from queued,
    # one the applicant was already told about (needs_you before and after),
    # then two fills.
    stages = iter(["queued", "needs_you", "queued", "needs_you"])

    async def stage(db, a, j):
        return next(stages)

    async def fill(db, a, j, state, ticked=None):
        return "needs_you"

    monkeypatch.setattr(auto_apply_router.gmail, "notify_job", record)
    monkeypatch.setattr(auto_apply_router.pipeline, "finish_application", finish)
    monkeypatch.setattr(auto_apply_router.pipeline, "record_fill", fill)
    monkeypatch.setattr(auto_apply_router, "fetch_stage", stage)
    base = f"/applicants/{applicant_id}/applications/{job_id}"
    async with _client(applicant_id) as c:
        for outcome in ("submitted", "failed", "skipped", "closed", "failed"):
            assert (await c.post(f"{base}/finish", json={"outcome": outcome})).status_code == 200
        await c.put(f"{base}/fill", json={"state": "needs_you"})  # queued -> needs_you: email
        await c.put(f"{base}/fill", json={"state": "needs_you"})  # already needs_you: none
    assert sent == [(applicant_id, "submitted", job_id), (applicant_id, "error", job_id), (applicant_id, "needs_input", job_id)]


async def test_test_email_stops_at_its_daily_cap(database, key, smtp, monkeypatch):
    """Fault (2026-12-16 audit): POST .../gmail/test had no cap, so a loop could make the applicant's own Gmail send
    without end and step around the notice cap. Past GMAIL_TEST_DAILY_CAP it answers 429 and sends nothing."""
    monkeypatch.setattr(get_settings(), "gmail_test_daily_cap", 2)
    applicant_id = await _seed(database)
    async with _client(applicant_id) as c:
        await c.put(f"/applicants/{applicant_id}/gmail/app-password", json={"address": "sam@gmail.com", "app_password": PASSWORD})
        before = len(smtp)
        codes = [(await c.post(f"/applicants/{applicant_id}/gmail/test")).status_code for _ in range(3)]
        refused = await c.post(f"/applicants/{applicant_id}/gmail/test")
    assert codes == [200, 200, 429]
    assert refused.json()["detail"] == "You've sent a lot of test emails today. Try again tomorrow."
    assert len([x for x in smtp[before:] if x["msg"] is not None]) == 2
