import smtplib
import uuid

import httpx
import pytest

import app.db
from app.config import get_settings
from app.models.gmail_connection import GmailConnection
from app.models.profiles import Applicant_Profile
from app.routers import gmail as routes
from app.schemas.profile import ApplicantProfileUpdate
from app.services import gmail
from app.services.daily_caps import Capped, OverDailyCap
from tests.test_gmail import google, key, oauth, smtp  # noqa: F401

pytestmark = pytest.mark.anyio

SUPPORT = "support@gethireloop.me"
ME = uuid.uuid4()


@pytest.fixture
def server(monkeypatch):
    monkeypatch.setattr(get_settings(), "notice_from_email", SUPPORT)
    monkeypatch.setattr(get_settings(), "smtp_host", "smtp.example.com")
    monkeypatch.setattr(get_settings(), "smtp_admin_email", "accounts@gethireloop.me")
    sent = []
    monkeypatch.setattr(gmail, "deliver", sent.append)
    return sent


@pytest.fixture
def saved(monkeypatch):
    rows = {Applicant_Profile: Applicant_Profile(
        id=ME, email="sam@example.com", full_name="Sam", notify_submitted=True, notify_needs_input=False,
        notify_errors=True)}
    taken = []

    class Session:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return False

        async def get(self, model, ident):
            return rows.get(model)

        async def commit(self):
            pass

    async def take(db, account_id, kind):
        taken.append(kind)
        if len(taken) > 2:
            raise OverDailyCap(kind)

    async def clean(db, address):
        return address == "bounced@example.com"

    monkeypatch.setattr(app.db, "get_sessionmaker", lambda: Session)
    monkeypatch.setattr(gmail, "take_daily", take)
    monkeypatch.setattr(gmail, "is_suppressed", clean)
    rows["taken"] = taken
    return rows


async def test_the_server_sends_from_its_own_address_to_the_account(server, saved, smtp):  # noqa: F811
    assert await gmail.notify(ME, gmail.build_notice("submitted", title="Intern", company="Acme"))
    message, = server
    assert message["From"] == f"HireLoop <{SUPPORT}>"
    assert message["To"] == "sam@example.com"
    assert "Application submitted: Intern at Acme" in message["Subject"]
    assert "Settings > Notifications" in message.get_content()
    assert "connected Gmail" not in message.get_content()
    assert saved["taken"] == [Capped.SERVER_NOTICE] and not smtp


async def test_a_kind_that_is_off_is_not_sent_or_counted(server, saved):
    assert not await gmail.notify(ME, gmail.build_notice("needs_input"))
    assert not server and not saved["taken"]


async def test_a_connected_gmail_is_not_used_when_the_server_sends(server, saved, smtp):  # noqa: F811
    saved[GmailConnection] = GmailConnection(
        applicant_id=ME, method="smtp", address="sam@gmail.com", secret="x", notify_submitted=True, can_send=True)
    assert await gmail.notify(ME, gmail.build_notice("submitted"))
    assert len(server) == 1 and not smtp


async def test_server_notices_stop_at_the_daily_cap(server, saved):
    said = [await gmail.notify(ME, gmail.build_notice("error")) for _ in range(3)]
    assert said == [True, True, False] and len(server) == 2


async def test_a_bounced_address_gets_nothing(server, saved):
    saved[Applicant_Profile].email = "bounced@example.com"
    assert not await gmail.notify(ME, gmail.build_notice("submitted"))
    assert not server


async def test_a_refused_server_notice_never_raises_or_logs_the_address(server, saved, monkeypatch, caplog):
    def refuse(message):
        raise smtplib.SMTPRecipientsRefused({"sam@example.com": (550, b"no")})

    monkeypatch.setattr(gmail, "deliver", refuse)
    assert not await gmail.notify(ME, gmail.build_notice("submitted"))
    assert "sam@example.com" not in caplog.text and "SMTPRecipientsRefused" in caplog.text


@pytest.mark.parametrize("missing", ["notice_from_email", "smtp_host"])
def test_without_both_settings_gmail_still_sends(server, monkeypatch, missing):
    assert gmail.server_sends()
    monkeypatch.setattr(get_settings(), missing, "")
    assert not gmail.server_sends()
    assert routes._status(None).notices_from is None


def test_settings_learns_who_sends(server):
    assert routes._status(None).notices_from == SUPPORT


def _scopes(url: str) -> set[str]:
    return set(httpx.URL(url).params["scope"].split())


def _row(**over) -> GmailConnection:
    return GmailConnection(**{
        "applicant_id": ME, "method": "oauth", "address": "sam@gmail.com", "secret": "x", "can_send": True,
        "notify_submitted": True, "notify_needs_input": True, "notify_errors": True,
        "read_replies": False, "read_codes": False, "can_read": False} | over)


SEND = gmail.SEND_SCOPE
READ = gmail.READ_SCOPE


@pytest.mark.parametrize(("row", "asked", "scopes"), [
    (None, {}, {SEND}),
    (None, {"codes": True}, {READ}),
    (None, {"read": True}, {READ}),
    ({}, {"codes": True}, {SEND, READ}),
    ({"method": "smtp"}, {"codes": True}, {SEND, READ}),
    ({"can_send": False, "read_codes": True}, {"read": True}, {READ}),
    ({"can_send": False, "read_codes": True}, {}, {SEND, READ}),
])
async def test_google_is_asked_only_for_what_is_used(oauth, row, asked, scopes):  # noqa: F811
    class Db:
        async def get(self, model, ident):
            return None if row is None else _row(**row)

    url = (await routes.oauth_start(**{"read": False, "codes": False} | asked, applicant_id=ME, session=Db())).url
    assert _scopes(url) - {"openid", "email"} == scopes
    state = httpx.URL(url).params["state"]
    assert gmail.asks_to_send(state) is (SEND in scopes)
    if row and row.get("read_codes") and not asked:
        assert gmail.asks_for_codes(state)


@pytest.mark.parametrize("row", [None, {}, {"method": "smtp"}])
async def test_the_live_site_never_asks_to_send(oauth, server, row):  # noqa: F811
    class Db:
        async def get(self, model, ident):
            return None if row is None else _row(**row)

    url = (await routes.oauth_start(read=False, codes=True, applicant_id=ME, session=Db())).url
    assert _scopes(url) - {"openid", "email"} == {READ}
    with pytest.raises(routes.HTTPException) as refused:
        await routes.oauth_start(read=False, codes=False, applicant_id=ME, session=Db())
    assert refused.value.status_code == 409


def _google_grants(monkeypatch, scope: str) -> None:
    import jwt

    token = jwt.encode(
        {"email": "sam@gmail.com", "email_verified": True, "aud": "client-id", "iss": "https://accounts.google.com"},
        "a-test-key-long-enough-for-hs256-x", algorithm="HS256")
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(
        lambda request: httpx.Response(200, json={"refresh_token": "rt", "id_token": token, "scope": scope}))))


async def test_reading_alone_needs_no_send_permission(oauth, monkeypatch):  # noqa: F811
    _google_grants(monkeypatch, f"openid email {READ}")
    assert await gmail.exchange_code("c", send=False, read=True) == ("rt", "sam@gmail.com")
    with pytest.raises(gmail.GmailRefused, match="send email"):
        await gmail.exchange_code("c", send=True, read=True)
    _google_grants(monkeypatch, "openid email")
    with pytest.raises(gmail.GmailRefused, match="read email"):
        await gmail.exchange_code("c", send=False, read=True)


def test_a_sign_in_started_before_this_change_still_asked_to_send(oauth):  # noqa: F811
    import datetime

    import jwt

    old = jwt.encode(
        {"sub": str(ME), "purpose": "gmail", "exp": datetime.datetime.now(datetime.UTC) + datetime.timedelta(minutes=1)},
        gmail._state_key(), algorithm="HS256")
    assert gmail.asks_to_send(old)


async def test_a_gmail_that_only_reads_is_never_sent_from(oauth, saved, smtp):  # noqa: F811
    saved[GmailConnection] = _row(can_send=False, read_codes=True)
    assert not await gmail.notify(ME, gmail.build_notice("submitted"))
    assert not smtp and routes._status(saved[GmailConnection]).can_send is False


@pytest.mark.parametrize("name", ["notify_submitted", "notify_needs_input", "notify_errors"])
def test_the_profile_takes_each_switch_but_not_null(name):
    assert getattr(ApplicantProfileUpdate(**{name: True}), name) is True
    with pytest.raises(ValueError):
        ApplicantProfileUpdate(**{name: None})
