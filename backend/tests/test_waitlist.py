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
    waitlist.networks.reset()
    monkeypatch.setattr(get_settings(), "signup_allowed_emails", OWNER)
    monkeypatch.setattr(get_settings(), "hireloop_admins", OWNER)
    yield
    waitlist.senders.reset()
    waitlist.networks.reset()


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


async def test_a_network_is_capped_but_no_one_else_is(database, monkeypatch):
    monkeypatch.setattr(waitlist.networks, "limit", 3)
    for n in range(3):
        body = {"email": f"p{n}@example.com", "reason": "Hi"}
        assert (await _join(body, ip=f"203.0.113.{n}")).status_code == 202
    late = {"email": "late@example.com", "reason": "Hi"}
    assert (await _join(late, ip="203.0.113.99")).status_code == 429
    assert (await _join(late, ip="198.51.100.4")).status_code == 202


@pytest.mark.parametrize(("one", "other", "same_sender", "same_network"), [
    ("203.0.113.7", "203.0.113.8", False, True),
    ("203.0.113.7", "203.0.114.7", False, False),
    ("::ffff:203.0.113.7", "203.0.113.7", True, True),
    ("2001:db8:1:2::1", "2001:db8:1:2:ffff::9", True, True),
    ("2001:db8:1:2::1", "2001:db8:1:3::1", False, True),
    ("2001:db8:1:2::1", "2001:db8:2:2::1", False, False),
    ("not an address", "not an address", True, True),
])
def test_addresses_one_person_can_hold_count_together(one, other, same_sender, same_network):
    a, b = waitlist._keys(one), waitlist._keys(other)
    assert (a[0] == b[0], a[1] == b[1]) == (same_sender, same_network)


async def test_the_waitlist_has_pages(database, as_owner, monkeypatch):
    monkeypatch.setattr("app.queries.waitlist.PAGE_SIZE", 1)
    await _join({"email": "first@example.com", "reason": "Hi"})
    await _join({"email": "second@example.com", "reason": "Hi"})
    async with _api() as api:
        page = (await api.get("/admin/waitlist", params={"page": 2})).json()
    assert [entry["email"] for entry in page["entries"]] == ["second@example.com"]
    assert (page["counts"]["waiting"], page["page_size"]) == (2, 1)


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
    waitlist.networks.begin("somewhere")
    monkeypatch.setattr(waitlist, "_senders_day", None)
    waitlist._forget_yesterday(waitlist.datetime.date(2026, 12, 25))
    assert (waitlist.senders._seen, waitlist.networks._seen) == ({}, {})


@pytest.fixture
def confirm_mail(monkeypatch):
    sent = []

    async def send(to, token):
        sent.append((to, token))
        return True

    monkeypatch.setattr(get_settings(), "smtp_host", "smtp.example.com")
    monkeypatch.setattr(waitlist, "send_confirm_email", send)
    return sent


async def _confirm(token):
    async with _api() as api:
        return await api.post("/waitlist/confirm", json={"token": token})


async def test_a_request_waits_only_once_its_email_is_confirmed(database, as_owner, confirm_mail):
    await _join()
    assert await _rows(database) == [("nina@example.com", "Applying to a lot of roles.", "unconfirmed")]
    [(to, token)] = confirm_mail
    assert to == "nina@example.com"

    assert (await _confirm(token)).status_code == 204

    assert (await _entries())["counts"] == {"unconfirmed": 0, "waiting": 1, "approved": 0, "declined": 0}
    assert (await _confirm(token)).status_code == 404
    assert (await _confirm("x" * 43)).status_code == 404


async def test_a_strangers_request_never_replaces_the_real_one(database, as_owner, confirm_mail):
    await _join({"email": "nina@example.com", "reason": "Rude words"}, ip="198.51.100.4")
    await _join()
    [_, (_, own)] = confirm_mail
    await _confirm(own)
    assert await _rows(database) == [("nina@example.com", "Applying to a lot of roles.", "waiting")]

    again = await _join({"email": "nina@example.com", "reason": "Rude words"}, ip="198.51.100.4")
    assert again.status_code == 202
    assert len(confirm_mail) == 2


async def test_a_declined_person_can_ask_again(database, as_owner, confirm_mail):
    await _join()
    await _confirm(confirm_mail[0][1])
    [entry] = (await _entries())["entries"]
    await _decide(entry, "decline")
    await _join({"email": "nina@example.com", "reason": "Second try"})
    await _confirm(confirm_mail[1][1])
    assert await _rows(database) == [("nina@example.com", "Second try", "waiting")]


async def test_a_link_works_for_a_week(database, confirm_mail):
    await _join()
    async with database() as s:
        await s.execute(text("UPDATE waitlist_entries SET created_at = now() - interval '8 days'"))
        await s.commit()
    assert (await _confirm(confirm_mail[0][1])).status_code == 404


async def test_one_address_is_mailed_a_few_times_a_day(database, confirm_mail):
    for n in range(5):
        assert (await _join(ip=f"198.51.{n}.4")).status_code == 202
    assert len(confirm_mail) == waitlist.MAILS_PER_EMAIL


async def test_a_flood_clears_old_unconfirmed_requests_and_shuts_no_one_out(
    database, as_owner, confirm_mail, monkeypatch
):
    monkeypatch.setattr(waitlist, "MAILS_PER_DAY", 1)
    monkeypatch.setattr(waitlist, "UNCONFIRMED_KEPT", 2)
    await _join()
    await _confirm(confirm_mail[0][1])
    for n in range(4):
        body = {"email": f"p{n}@example.com", "reason": "Hi"}
        assert (await _join(body, ip=f"198.51.{n}.4")).status_code == 202
    assert len(confirm_mail) == 1
    known = await _join(ip="198.51.200.4")
    unknown = await _join({"email": "new@example.com", "reason": "Hi"}, ip="198.51.201.4")
    assert known.json() == unknown.json() == {"next": "kept"}
    assert [(row[0], row[2]) for row in await _rows(database)] == [
        ("new@example.com", "unconfirmed"), ("nina@example.com", "waiting"), ("p3@example.com", "unconfirmed")
    ]


async def test_an_unconfirmed_request_can_be_approved_or_removed(database, as_owner, confirm_mail, mail):
    await _join()
    await _join({"email": "sam@example.com", "reason": "Hi"})
    by_email = {entry["email"]: entry for entry in (await _entries("unconfirmed"))["entries"]}
    assert (await _decide(by_email["nina@example.com"], "approve")).json()["status"] == "approved"
    assert (await _decide(by_email["sam@example.com"], "decline")).status_code == 200
    assert mail == ["nina@example.com"]
    assert [(row[0], row[2]) for row in await _rows(database)] == [("nina@example.com", "approved")]


async def test_a_link_that_never_left_does_not_count(database, monkeypatch):
    async def fails(to, token):
        return False

    monkeypatch.setattr(get_settings(), "smtp_host", "smtp.example.com")
    monkeypatch.setattr(waitlist, "send_confirm_email", fails)
    assert (await _join()).json() == {"next": "confirm"}
    async with database() as s:
        assert await s.scalar(text("SELECT count(*) FROM waitlist_entries WHERE mailed_at IS NOT NULL")) == 0


async def test_with_no_mail_server_a_request_waits_at_once(database):
    assert (await _join()).json() == {"next": "listed"}
