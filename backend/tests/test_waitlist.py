import uuid

import httpx
import pytest
from sqlalchemy import text

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.routers import admin_accounts, waitlist
from app.schemas.auth import AccountType, AuthenticatedAccount

pytestmark = pytest.mark.anyio

OWNER = "owner@example.com"
NINA = {"email": "Nina@Example.com", "reason": "  Applying to a lot of roles.  "}


@pytest.fixture(autouse=True)
def invite_only(monkeypatch):
    waitlist.senders.reset()
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", OWNER)
    monkeypatch.setattr(get_settings(), "hireloop_admins", OWNER)
    yield
    waitlist.senders.reset()


@pytest.fixture
def mail(monkeypatch):
    sent = []

    async def send(to):
        sent.append(to)
        return True

    monkeypatch.setattr(admin_accounts, "send_approval_email", send)
    return sent


@pytest.fixture
async def as_owner(database):
    owner = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": owner})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :e, 'Olive Owner')"),
            {"id": owner, "e": OWNER},
        )
        await s.commit()
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=owner, email=OWNER, full_name="Olive Owner", account_type=AccountType.APPLICANT, onboarding_completed=True
    )
    yield
    app.dependency_overrides.pop(get_current_account, None)


def _api(peer="127.0.0.1"):
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app, client=(peer, 123)), base_url="http://test")


async def _join(body=NINA, ip="203.0.113.7"):
    async with _api() as api:
        return await api.post("/waitlist", json=body, headers={"x-workit-client-ip": ip})


async def _rows(database):
    async with database() as s:
        found = await s.execute(text("SELECT email, reason, status FROM waitlist_entries ORDER BY email"))
        return [tuple(row) for row in found.all()]


async def test_a_request_waits_with_its_email_lower_cased(database):
    assert (await _join()).status_code == 202
    assert await _rows(database) == [("nina@example.com", "Applying to a lot of roles.", "waiting")]


async def test_a_repeated_email_gets_the_same_answer_and_changes_nothing(database):
    first = await _join()
    again = await _join({"email": "nina@example.com", "reason": "Something else"})
    assert (again.status_code, again.json()) == (first.status_code, first.json())
    assert await _rows(database) == [("nina@example.com", "Applying to a lot of roles.", "waiting")]


@pytest.mark.parametrize("body", [
    {"email": "nina@example.com", "reason": "   "},
    {"email": "nina@example.com", "reason": "x" * 1001},
    {"email": "nina@example.com", "reason": "a\x00b"},
    {"email": "not an email", "reason": "Hello"},
    {"email": "nina@example.com", "reason": "Hello", "status": "approved"},
])
async def test_a_bad_request_is_refused(body):
    assert (await _join(body)).status_code == 422


async def test_one_sender_is_capped(database):
    for n in range(waitlist.PER_SENDER_PER_DAY):
        assert (await _join({"email": f"p{n}@example.com", "reason": "Hi"})).status_code == 202
    assert (await _join({"email": "late@example.com", "reason": "Hi"})).status_code == 429
    assert (await _join({"email": "late@example.com", "reason": "Hi"}, ip="203.0.113.8")).status_code == 202


async def test_everyone_together_is_capped(database, monkeypatch):
    monkeypatch.setattr(waitlist, "PER_DAY", 1)
    assert (await _join()).status_code == 202
    assert (await _join({"email": "late@example.com", "reason": "Hi"}, ip="203.0.113.8")).status_code == 429


async def test_an_open_hireloop_has_no_waitlist(monkeypatch):
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", "")
    assert (await _join()).status_code == 404
    async with _api() as api:
        assert (await api.get("/waitlist")).json() == {"invite_only": False}


async def test_an_invite_only_hireloop_says_so():
    async with _api() as api:
        assert (await api.get("/waitlist")).json() == {"invite_only": True}


async def _entries(status="waiting"):
    async with _api() as api:
        return (await api.get("/admin/waitlist", params={"status": status})).json()


async def _decide(entry, act):
    async with _api() as api:
        return await api.post(f"/admin/waitlist/{entry['id']}/{act}")


async def test_an_approval_lets_the_email_sign_up_at_once(database, as_owner, mail):
    from app.db import get_sessionmaker
    from app.routers.auth import _require_invite

    await _join()
    [entry] = (await _entries())["entries"]
    async with get_sessionmaker()() as db:
        with pytest.raises(Exception, match="invite-only"):
            await _require_invite(db, "nina@example.com")

    res = await _decide(entry, "approve")

    assert res.status_code == 200
    assert res.json()["status"] == "approved"
    assert res.json()["emailed_at"]
    assert mail == ["nina@example.com"]
    async with get_sessionmaker()() as db:
        await _require_invite(db, "NINA@example.com")


async def test_a_double_press_sends_one_email(database, as_owner, mail):
    await _join()
    [entry] = (await _entries())["entries"]
    await _decide(entry, "approve")
    assert (await _decide(entry, "approve")).status_code == 200
    assert mail == ["nina@example.com"]


async def test_a_failed_email_keeps_the_approval(database, as_owner, monkeypatch):
    async def fails(to):
        return False

    monkeypatch.setattr(admin_accounts, "send_approval_email", fails)
    await _join()
    [entry] = (await _entries())["entries"]
    res = await _decide(entry, "approve")
    assert (res.status_code, res.json()["status"], res.json()["emailed_at"]) == (200, "approved", None)


async def test_a_declined_email_can_be_approved_later(database, as_owner, mail):
    await _join()
    [entry] = (await _entries())["entries"]
    assert (await _decide(entry, "decline")).json()["status"] == "declined"
    assert mail == []
    [entry] = (await _entries("declined"))["entries"]
    assert (await _decide(entry, "approve")).json()["status"] == "approved"


async def test_an_unknown_request_is_not_found(database, as_owner, mail):
    assert (await _decide({"id": uuid.uuid4()}, "approve")).status_code == 404


async def test_a_second_approval_while_the_email_is_sending_sends_nothing(database, as_owner, monkeypatch):
    sent = []
    await _join()
    [entry] = (await _entries())["entries"]

    async def slow(to):
        sent.append(to)
        if len(sent) == 1:
            assert (await _decide(entry, "approve")).status_code == 200
        return True

    monkeypatch.setattr(admin_accounts, "send_approval_email", slow)
    await _decide(entry, "approve")
    assert sent == ["nina@example.com"]


async def test_someone_with_an_account_leaves_the_waitlist(database, as_owner, mail):
    await _join()
    [entry] = (await _entries())["entries"]
    await _decide(entry, "approve")
    nina = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": nina})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, 'nina@example.com', 'Nina')"),
            {"id": nina},
        )
        await s.commit()
    page = await _entries("approved")
    assert (page["entries"], page["counts"]["approved"]) == ([], 0)


async def test_a_deleted_person_needs_a_new_approval(database, as_owner, mail, monkeypatch):
    async def erased(account_id):
        return None

    monkeypatch.setattr(admin_accounts, "erase_account", erased)
    await _join()
    [entry] = (await _entries())["entries"]
    await _decide(entry, "approve")
    nina = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": nina})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, 'nina@example.com', 'Nina')"),
            {"id": nina},
        )
        await s.commit()
    async with _api() as api:
        assert (await api.delete(f"/admin/users/{nina}")).status_code == 204
    assert await _rows(database) == []


async def test_yesterdays_senders_are_forgotten(monkeypatch):
    waitlist.senders.begin("someone")
    monkeypatch.setattr(waitlist, "_senders_day", None)
    waitlist._forget_yesterday(waitlist.datetime.date(2026, 12, 25))
    assert waitlist.senders._seen == {}
