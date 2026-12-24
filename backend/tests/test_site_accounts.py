"""
routers/site_accounts.py against real Postgres (skipped without one): the
passwords the extension makes for hiring systems' sites, sealed at rest.
"""

import base64
import os
import uuid

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import text

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.routers import site_accounts
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import site_secrets

pytestmark = pytest.mark.anyio

WORKDAY = "https://acme.wd5.myworkdayjobs.com/en-US/External/job/X/apply/applyManually"


async def _seed(database, applicant_id: uuid.UUID, email: str) -> None:
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam Seeker')"),
            {"id": applicant_id, "email": email},
        )
        await session.commit()


def _account(applicant_id: uuid.UUID, kind: AccountType = AccountType.APPLICANT) -> AuthenticatedAccount:
    return AuthenticatedAccount(
        id=applicant_id, email="login@example.com", full_name="Sam Seeker", account_type=kind, onboarding_completed=True
    )


@pytest.fixture
def key(monkeypatch):
    raw = base64.b64encode(os.urandom(32)).decode()
    monkeypatch.setattr(get_settings(), "site_accounts_key", raw)
    return raw


@pytest.fixture
async def student(database, key):
    applicant_id = uuid.uuid4()
    await _seed(database, applicant_id, f"sam{applicant_id.hex[:6]}@example.com")
    app.dependency_overrides[get_current_account] = lambda: _account(applicant_id)
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            client.applicant_id = applicant_id
            client.email = f"sam{applicant_id.hex[:6]}@example.com"
            client.database = database
            yield client
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_for_page_makes_saves_and_seals_a_password(student):
    res = await student.post("/site-accounts/for-page", json={"url": WORKDAY, "label": "Acme"})
    assert res.status_code == 200, res.text
    assert res.headers["cache-control"] == "no-store"
    body = res.json()
    assert body["created"] is True
    acct = body["account"]
    assert acct["site"] == "acme.wd5.myworkdayjobs.com"
    assert acct["login"] == student.email  # the profile's email
    assert acct["label"] == "Acme"
    password = acct["password"]
    assert len(password) == 20

    async with student.database() as session:
        sealed = (await session.execute(text("SELECT password_sealed FROM site_accounts WHERE id = :id"), {"id": acct["id"]})).scalar_one()
    assert password.encode() not in bytes(sealed)

    listed = (await student.get("/site-accounts")).json()
    assert [a["id"] for a in listed] == [acct["id"]]
    assert "password" not in listed[0]

    shown = await student.get(f"/site-accounts/{acct['id']}/password")
    assert shown.json() == {"password": password}
    assert shown.headers["cache-control"] == "no-store"


async def test_for_page_reuses_the_sites_account_and_never_replaces_it(student):
    first = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    again = (await student.post("/site-accounts/for-page", json={"url": "https://acme.wd5.myworkdayjobs.com/other"})).json()
    assert again["created"] is False
    assert again["account"]["id"] == first["id"]
    assert again["account"]["password"] == first["password"]
    other = (await student.post("/site-accounts/for-page", json={"url": "https://globex.wd1.myworkdayjobs.com/x"})).json()
    assert other["created"] is True and other["account"]["password"] != first["password"]


async def test_for_page_takes_the_login_and_maxlength_it_is_given(student):
    res = (await student.post("/site-accounts/for-page", json={"url": WORKDAY, "login": "other@example.com", "max_length": 16})).json()
    assert res["account"]["login"] == "other@example.com"
    assert len(res["account"]["password"]) == 16


async def test_sign_in_answers_the_sites_accounts_only(student):
    made = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    await student.post("/site-accounts/for-page", json={"url": "https://globex.wd1.myworkdayjobs.com/x"})
    res = await student.post("/site-accounts/sign-in", json={"url": "https://acme.wd5.myworkdayjobs.com/en-US/External/login"})
    assert res.status_code == 200
    assert res.headers["cache-control"] == "no-store"
    assert [(a["id"], a["password"]) for a in res.json()] == [(made["id"], made["password"])]
    assert (await student.post("/site-accounts/sign-in", json={"url": "https://nobody.icims.com/"})).json() == []


@pytest.mark.parametrize("url", ["http://acme.wd5.myworkdayjobs.com/x", "javascript:alert(1)", "not a url"])
async def test_refuses_an_address_that_isnt_https(student, url):
    assert (await student.post("/site-accounts/for-page", json={"url": url})).status_code == 400
    assert (await student.post("/site-accounts/sign-in", json={"url": url})).status_code == 400


async def test_edit_changes_password_and_login(student):
    acct = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    res = await student.patch(f"/site-accounts/{acct['id']}", json={"password": "Changed-on-site-1", "login": "new@example.com", "label": "Acme Corp"})
    assert res.status_code == 200, res.text
    assert res.json()["login"] == "new@example.com" and res.json()["label"] == "Acme Corp"
    assert "password" not in res.json()
    assert (await student.get(f"/site-accounts/{acct['id']}/password")).json()["password"] == "Changed-on-site-1"


async def test_delete_and_ownership(student, database):
    acct = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    stranger = uuid.uuid4()
    await _seed(database, stranger, f"x{stranger.hex[:6]}@example.com")
    app.dependency_overrides[get_current_account] = lambda: _account(stranger)
    assert (await student.get(f"/site-accounts/{acct['id']}/password")).status_code == 404
    assert (await student.delete(f"/site-accounts/{acct['id']}")).status_code == 404
    assert (await student.patch(f"/site-accounts/{acct['id']}", json={"label": "x"})).status_code == 404
    assert (await student.get("/site-accounts")).json() == []
    app.dependency_overrides[get_current_account] = lambda: _account(student.applicant_id)
    assert (await student.delete(f"/site-accounts/{acct['id']}")).status_code == 204
    assert (await student.get("/site-accounts")).json() == []


async def test_a_different_key_cant_open_and_says_so(student, monkeypatch):
    acct = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    monkeypatch.setattr(get_settings(), "site_accounts_key", base64.b64encode(os.urandom(32)).decode())
    res = await student.get(f"/site-accounts/{acct['id']}/password")
    assert res.status_code == 500
    assert acct["password"] not in res.text


async def test_no_key_is_503(student, monkeypatch):
    monkeypatch.setattr(get_settings(), "site_accounts_key", None)
    assert (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).status_code == 503


async def test_company_accounts_are_refused(student):
    app.dependency_overrides[get_current_account] = lambda: _account(student.applicant_id, AccountType.COMPANY)
    assert (await student.get("/site-accounts")).status_code == 403


async def test_add_by_hand_with_own_password_then_sign_in_fills_it(student):
    res = await student.post("/site-accounts", json={"site": "careers-globex.icims.com", "label": "Globex", "login": "me@example.com", "password": "Mine-123!"})
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["password"] is None, "a password the student typed is never echoed"
    assert body["account"]["site"] == "careers-globex.icims.com"
    assert body["account"]["sign_in_url"] == ""
    filled = (await student.post("/site-accounts/sign-in", json={"url": "https://careers-globex.icims.com/jobs/login"})).json()
    assert [(a["login"], a["password"]) for a in filled] == [("me@example.com", "Mine-123!")]
    again = await student.post("/site-accounts", json={"site": "https://careers-globex.icims.com/x", "login": "me@example.com"})
    assert again.status_code == 409


async def test_add_by_hand_without_a_password_makes_one(student):
    res = await student.post("/site-accounts", json={"site": "https://acme.taleo.net/careersection/login", "login": "me@example.com", "max_length": 14})
    assert res.status_code == 201
    made = res.json()["password"]
    assert len(made) == 14
    assert res.json()["account"]["sign_in_url"] == "https://acme.taleo.net/careersection/login"
    shown = await student.get(f"/site-accounts/{res.json()['account']['id']}/password")
    assert shown.json()["password"] == made


@pytest.mark.parametrize("site", ["http://acme.taleo.net", "javascript:alert(1)", " "])
async def test_add_by_hand_refuses_a_bad_site(student, site):
    res = await student.post("/site-accounts", json={"site": site, "login": "me@example.com"})
    assert res.status_code in (400, 422)


def test_clean_sign_in_url_drops_query_fragment_userinfo_keeps_port():
    got = site_secrets.clean_sign_in_url("https://bob:pw@Acme.example.com:8443/en/login?token=abc#frag")
    assert got == "https://acme.example.com:8443/en/login"
    assert site_secrets.clean_sign_in_url("https://a.example.com/x?y=1") == "https://a.example.com/x"
    assert len(site_secrets.clean_sign_in_url("https://a.example.com/" + "p" * 5000)) == 2000
    assert site_secrets.clean_sign_in_url("nonsense") == ""


def test_clean_sign_in_url_keeps_web_addresses_only():
    # The Passwords page prints it as a link, so never a javascript: one,
    # even with a host in it.
    assert site_secrets.clean_sign_in_url("javascript://example.com/%0aalert(1)") == ""
    assert site_secrets.clean_sign_in_url("data://example.com/x") == ""
    assert site_secrets.clean_sign_in_url("ftp://files.example.com/login") == ""
    assert site_secrets.clean_sign_in_url("HTTPS://Jobs.Example.com/login") == "https://jobs.example.com/login"
    assert site_secrets.clean_sign_in_url("http://localhost:3000/login") == "http://localhost:3000/login"


async def test_stored_sign_in_url_has_no_query_or_userinfo(student):
    await student.post("/site-accounts/for-page", json={"url": "https://u:p@acme.wd5.myworkdayjobs.com/login?t=secret#x"})
    listed = (await student.get("/site-accounts")).json()
    assert listed[0]["sign_in_url"] == "https://acme.wd5.myworkdayjobs.com/login"


async def test_duplicate_commit_race_is_409_not_500(student, monkeypatch):
    from app.routers import site_accounts as router

    body = {"site": "acme.example.com", "login": "a@example.com", "password": "pw-123456789"}
    assert (await student.post("/site-accounts", json=body)).status_code == 201
    # Hide the existing row from the check so the unique constraint is what fires.
    async def none(self, *a, **k):
        return None

    monkeypatch.setattr(router.AsyncSession, "scalar", none)
    res = await student.post("/site-accounts", json=body)
    assert res.status_code == 409


async def test_sign_in_skips_a_row_that_wont_open(student):
    good = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    other = (await student.post("/site-accounts", json={"site": "acme.wd5.myworkdayjobs.com", "login": "z@example.com", "password": "pw-123456789"})).json()["account"]
    async with student.database() as session:
        await session.execute(
            text("update site_accounts set password_sealed = :b where id = :i"),
            {"b": b"x" * 40, "i": uuid.UUID(other["id"])},
        )
        await session.commit()
    res = await student.post("/site-accounts/sign-in", json={"url": WORKDAY})
    assert res.status_code == 200
    assert [a["id"] for a in res.json()] == [good["id"]]


def test_load_key_rejects_weak_keys():
    with pytest.raises(site_secrets.KeyMissing):
        site_secrets.load_key(base64.b64encode(bytes(32)).decode())
    assert site_secrets.load_key(base64.b64encode(os.urandom(32)).decode())


async def test_every_reveal_is_audited_and_listed(student):
    acct = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    assert (await student.get(f"/site-accounts/{acct['id']}/password")).status_code == 200
    await student.post("/site-accounts/sign-in", json={"url": WORKDAY}, headers={"x-workit-extension": "1.0.0"})
    async with student.database() as session:
        rows = (
            await session.execute(
                text("SELECT applicant_id, account_id, endpoint, client FROM site_account_reveals ORDER BY revealed_at, endpoint")
            )
        ).all()
    assert {(r.endpoint, r.client) for r in rows} == {("for-page", "web"), ("password", "web"), ("sign-in", "extension")}
    assert all(r.applicant_id == student.applicant_id and str(r.account_id) == acct["id"] for r in rows)
    listed = (await student.get("/site-accounts")).json()
    assert listed[0]["last_revealed_at"] is not None


async def test_reveal_cap_answers_429_and_fills_have_their_own_budget(student, monkeypatch):
    monkeypatch.setattr(site_accounts, "REVEAL_LIMITS", {"web": 2, "fill": 3})
    acct = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    url = f"/site-accounts/{acct['id']}/password"
    assert (await student.get(url)).status_code == 200
    assert (await student.get(url)).status_code == 200
    third = await student.get(url)
    assert third.status_code == 429 and int(third.headers["retry-after"]) >= 1
    # The web cap does not starve the extension's fill (one fill already spent).
    assert (await student.post("/site-accounts/sign-in", json={"url": WORKDAY})).status_code == 200
    assert (await student.post("/site-accounts/sign-in", json={"url": WORKDAY})).status_code == 200
    assert (await student.post("/site-accounts/sign-in", json={"url": WORKDAY})).status_code == 429
    # A refused reveal is not audited.
    async with student.database() as session:
        n = (await session.execute(text("SELECT count(*) FROM site_account_reveals WHERE endpoint = 'password'"))).scalar_one()
    assert n == 2


def test_reveal_window_slides(monkeypatch):
    monkeypatch.setattr(site_accounts, "REVEAL_LIMITS", {"web": 1, "fill": 1})
    monkeypatch.setattr(site_accounts, "_reveal_hits", site_accounts.defaultdict(site_accounts.deque))
    clock = [1000.0]
    monkeypatch.setattr(site_accounts.time, "monotonic", lambda: clock[0])
    who = uuid.uuid4()
    site_accounts._spend_reveal(who, "web")
    with pytest.raises(HTTPException) as err:
        site_accounts._spend_reveal(who, "web")
    assert err.value.status_code == 429 and err.value.headers["Retry-After"] == str(site_accounts.REVEAL_WINDOW)
    site_accounts._spend_reveal(uuid.uuid4(), "web")  # another student is unaffected
    clock[0] += site_accounts.REVEAL_WINDOW
    site_accounts._spend_reveal(who, "web")


async def test_edit_that_loses_a_race_for_a_login_answers_409(student, monkeypatch):
    """Fault (2026-12-16 audit): two edits at once could both pass the duplicate check, and the second commit's
    unique-index error came back as a 500. The check here is made to miss, as it does in that race."""
    first = (await student.post("/site-accounts", json={"site": WORKDAY, "login": "a@example.com", "password": "Pw-one-1"})).json()
    second = (await student.post("/site-accounts", json={"site": WORKDAY, "login": "b@example.com", "password": "Pw-two-2"})).json()
    assert first.get("account") and second.get("account"), (first, second)

    async def no_duplicate_seen(self, *args, **kwargs):
        return None

    monkeypatch.setattr(site_accounts.AsyncSession, "scalar", no_duplicate_seen)
    res = await student.patch(f"/site-accounts/{second['account']['id']}", json={"login": "a@example.com"})
    monkeypatch.undo()
    assert res.status_code == 409, res.text
    logins = sorted(a["login"] for a in (await student.get("/site-accounts")).json())
    assert logins == ["a@example.com", "b@example.com"]


async def test_a_typed_sign_in_is_saved_beside_the_old_one_and_fills_first(student):
    old = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    res = await student.post("/site-accounts/typed", json={"url": WORKDAY, "login": "new@example.com", "password": "Mine-123!"})
    assert res.status_code == 200, res.text
    assert "password" not in res.json()
    filled = (await student.post("/site-accounts/sign-in", json={"url": WORKDAY})).json()
    assert [(a["login"], a["password"]) for a in filled] == [("new@example.com", "Mine-123!"), (old["login"], old["password"])]


async def test_a_typed_password_replaces_the_one_saved_for_that_email(student):
    old = (await student.post("/site-accounts/for-page", json={"url": WORKDAY})).json()["account"]
    res = await student.post("/site-accounts/typed", json={"url": WORKDAY, "login": old["login"].upper(), "password": "Mine-123!"})
    assert res.json()["id"] == old["id"]
    assert (await student.get(f"/site-accounts/{old['id']}/password")).json()["password"] == "Mine-123!"


async def test_a_typed_sign_in_is_refused_off_https(student):
    res = await student.post("/site-accounts/typed", json={"url": "http://acme.example/x", "login": "a@example.com", "password": "x"})
    assert res.status_code == 400
