import base64
import datetime
import uuid

import httpx
import pytest
from sqlalchemy import text

from app.config import get_settings
from app.db import get_session
from app.main import app
from app.models.dto import application_stage
from app.models.gmail_connection import GmailConnection
from app.models.profiles import Applicant_Profile
from app.routers import autofill as helper_routes
from app.routers import gmail as routes
from app.schemas.auto_apply_settings import AutoApplySettings
from app.services import gmail, gmail_codes, gmail_reading
from app.services.bank import Bank
from tests.test_gmail import _clear_overrides, _client, _seed, key, oauth  # noqa: F401
from tests.test_gmail_reading import inbox  # noqa: F401

pytestmark = pytest.mark.anyio

PAGE = "acme.wd5.myworkdayjobs.com"
SINCE = datetime.datetime(2026, 12, 28, 12, tzinfo=datetime.UTC)
WORKDAY = "Acme <acme@myworkday.com>"


def _email(subject: str, body: str, sender: str = WORKDAY, minutes: int = 1) -> gmail_reading.Email:
    return gmail_reading.Email(
        id=str(minutes), sender=sender, subject=subject, body=body, at=SINCE + datetime.timedelta(minutes=minutes))


def _coded(code: str, sender: str = WORKDAY, minutes: int = 1) -> gmail_reading.Email:
    return _email("Verify", f"Your verification code is {code}.", sender, minutes)


@pytest.mark.parametrize(("subject", "body", "code"), [
    ("Verify your email", "Your verification code is 482913.", "482913"),
    ("482913 is your verification code", "", "482913"),
    ("Verify", "Your one time code is 482913.", "482913"),
    ("Verify", "Your 6-digit code is 482913.", "482913"),
    ("Verify", "Enter the 8 digit code:\n\n48291357", "48291357"),
    ("Your code", "Enter this security code:\n\nK7P2QX\n\nIt expires soon.", "K7P2QX"),
    ("Verify", "Job 20261187: your verification code is 4821.", "4821"),
    ("Verify", "Reference 998877 - verification code is 4821.", "4821"),
    ("Verify", "Your one-time passcode: 4821 and it expires 2026-12-28.", "4821"),
    ("Confirm Your Identity", "You must confirm your identity using the one-time pass code: 482913\n\nNote: This code will expire in 10 minutes.", "482913"),
    ("Confirm Your Identity", "Your pass code is 482913.", "482913"),
    ("Parking", "Collect your parking pass. Code of conduct 482913 applies.", None),
    ("Verify", "Copyright 2026. Please verify your account with the link.", None),
    ("Verify", "Your verification code is on its way.\n\n\u00a9 2026 Acme", None),
    ("Verify", "Your VERIFICATION CODE is on its way.", None),
    ("Verify", "Your verification code is on its way. Founded in 1998.", None),
    ("Verify", "Your verification code is 1998.", "1998"),
    ("Verify", "Enter this code:\n\n2024", "2024"),
    ("Verify", "Your verification code is 111111 or 222222.", None),
    ("Verify", "Your verification code is 111111. Your security code is 222222.", None),
    ("Your application", "Requisition 482913 was received.", None),
    ("Your address", "ZIP code: 02110", None),
    ("Verify", "Your security code expires soon. Read on. Order 482913 shipped.", None),
    ("Verify", "Enter this verification code to finish applying to job 104322:\n\n482913", "482913"),
    ("Verify", "Here is your verification code for requisition 104322.\n\n482913", "482913"),
    ("Verify", "Your verification code for Acme (Job 104322) is 482913.", "482913"),
    ("Verify", "Please enter the verification code on the page for requisition JR104322.", None),
    ("Verify", "Do not share your security code. Job ID: 104322", None),
    ("Verify", "Enter the verification code we sent in a separate email. Acme, Boston, MA 02110", None),
    ("Verify", "Job code: 104322", None),
    ("Verify", "Your verification code expires in 1440 minutes.", None),
    ("Verify", "Your verification code is below. It expires soon.\n\n482913", "482913"),
    ("Verify", "Verification code page for posting #104322 and No. 104323.", None),
    ("Verify", "Use the verification code below to finish applying for this job.\n\n482913", "482913"),
    ("Verify", "Enter this verification code to apply for the job:\n\n482913", "482913"),
    ("Verify", "Your verification code is 482913\n\nHours of support: 9-5", "482913"),
    ("Verify", "Your verification code will follow. Candidate ID is 482913", None),
    ("Verify", "Your verification code will follow. Job ID - 482913", None),
    ("Verify", "Do not share your security code. Posting ID - 104322", None),
    ("Verify", "Your verification code will follow. Order number 482913", None),
    ("Verify", "Your verification code will follow. Application number: 482913", None),
    ("Verify", "Your verification code will follow. Write to PO Box 12345, Austin, Texas 78701.", None),
    ("Verify", "Your verification code expires in 1440 mins.", None),
    ("Verify", "Your reference code is 482913.", None),
    ("Verify", "Your application reference code: 482913", None),
    ("Verify", "Requisition code: 482913", None),
    ("Verify", "Req code: 482913", None),
    ("Verify", "Your referral code is 482913.", None),
    ("Verify", "Error code: 500123", None),
    ("Verify", "Area code: 94103", None),
    ("Verify", "Your code is 482913.", "482913"),
    ("Verify", "Code: 482913", "482913"),
    ("Verify", "Your passcode is 482913.", "482913"),
    ("Verify", "Enter the code below to verify your email.\n\n482913", "482913"),
])
def test_the_code_in_an_email(subject, body, code):
    assert gmail_codes.code_in(_email(subject, body)) == code


@pytest.mark.parametrize(("host", "sender", "yes"), [
    ("acme.wd5.myworkdayjobs.com", "Acme <acme@myworkday.com>", True),
    ("careers-acme.icims.com", "x@talent.icims.com", True),
    ("careers.acme.com", "Acme <no-reply@acme.com>", True),
    ("acme.wd5.myworkdayjobs.com", "Google <no-reply@accounts.google.com>", False),
    ("careers.acme.com", "x@notacme.com", False),
    ("careers.acme.com", "myworkday.com <x@evil.com>", False),
    ("careers.acme.com", "x@com", False),
    ("careers.acme.com", "Acme", False),
    ("jobs.acme.co.uk", "Acme <no-reply@acme.co.uk>", True),
    ("acme.co.uk", "Acme <no-reply@mail.acme.co.uk>", True),
    ("jobs.acme.co.uk", "x@other.co.uk", False),
    ("jobs.acme.co.uk", "x@co.uk", False),
    ("jobs.acme.com.au", "x@com.au", False),
    ("co.uk", "x@other.co.uk", False),
    ("x.ai", "x.ai <no-reply@x.ai>", True),
    ("careers.hp.io", "HP <no-reply@hp.io>", True),
])
def test_only_the_sites_own_mail(host, sender, yes):
    assert gmail_codes.site_sends(host, sender) is yes


def test_a_resent_code_wins():
    messages = [_coded("222222", minutes=5), _coded("111111", minutes=1), _email("Welcome", "Hello.", minutes=9)]
    assert gmail_codes.pick(messages, PAGE, SINCE) == gmail_codes.Found(
        "222222", WORKDAY, SINCE + datetime.timedelta(minutes=5), True)


def test_a_newer_unclear_code_hides_the_older_one():
    unclear = _email("Verify", "Your verification code is 222222 or 333333.", minutes=5)
    assert gmail_codes.pick([_coded("111111"), unclear], PAGE, SINCE) == "none"


def test_two_senders_give_none():
    messages = [_coded("111111"), _coded("222222", "other@myworkday.com", 2)]
    assert gmail_codes.pick(messages, PAGE, SINCE) == "several"


def test_an_older_email_is_ignored():
    assert gmail_codes.pick([_coded("111111", minutes=-1)], PAGE, SINCE) == "none"


def test_a_tracked_company_counts_only_when_wide():
    message = _coded("111111", "hr@acme.com")
    acme = gmail_reading.Tracked(uuid.uuid4(), "Acme", "Engineer", "acme.com", application_stage.in_progress, SINCE)
    assert gmail_codes.pick([message], PAGE, SINCE) == "none"
    assert gmail_codes.pick([message], PAGE, SINCE, []) == "none"
    assert gmail_codes.pick([message], PAGE, SINCE, [acme]) == gmail_codes.Found("111111", "hr@acme.com", message.at, False)


def test_a_hiring_system_counts_only_when_wide():
    message = _coded("111111", "x@talent.icims.com")
    assert gmail_codes.pick([message], PAGE, SINCE) == "none"
    assert gmail_codes.pick([message], PAGE, SINCE, []) == gmail_codes.Found(
        "111111", "x@talent.icims.com", message.at, False)


def test_a_code_in_an_html_table():
    markup = "<p>Your verification code is</p><table><tr><td>482913</td></tr></table>"
    message = gmail_reading.parse({"id": "m1", "internalDate": "1766600000000", "payload": {
        "mimeType": "text/html", "headers": [], "body": {"data": base64.urlsafe_b64encode(markup.encode()).decode()}}})
    assert gmail_codes.code_in(message) == "482913"


OTP = "Workday <no-reply@otp.workday.com>"
LINK = f"https://{PAGE}/en-US/Careers/activate/made-up-token/?redirect=%2Fen-US%2FCareers%2Flogin"


def _linked(address: str = LINK, words: str = "Verify your account", sender: str = OTP, minutes: int = 1, more: str = ""):
    markup = f'<p>Hello</p><a href="{address}">{words}</a>{more}'
    return gmail_reading.Email(
        id=str(minutes), sender=sender, subject="Verify your candidate account", body="Hello", markup=markup,
        at=SINCE + datetime.timedelta(minutes=minutes))


def _link(messages, host: str = PAGE) -> str | None:
    found = gmail_codes.link_for(messages, host, SINCE)
    return found and found.url


def test_the_verification_link_of_the_page():
    assert gmail_codes.link_for([_linked()], PAGE, SINCE) == gmail_codes.Link(
        LINK, OTP, SINCE + datetime.timedelta(minutes=1))


@pytest.mark.parametrize("address", [
    LINK.replace("https://", "http://"),
    LINK.replace("https://", "https://sam@"),
    LINK.replace("https://", "https://sam:pw@"),
    LINK.replace(PAGE, f"{PAGE}:8443"),
    LINK.replace(PAGE, f"{PAGE}."),
    LINK.replace(PAGE, "other.wd5.myworkdayjobs.com"),
    LINK.replace(PAGE, "wd5.myworkdaysite.com"),
    LINK.replace(PAGE, f"{PAGE}.evil.example"),
    LINK.replace(PAGE, "evil.example"),
    LINK.replace("acme", "\u0430cme"),
    LINK.replace(PAGE, f"evil.example\\@{PAGE}"),
    f"https://{PAGE}/activate/x?next=https://evil.example/",
    f"https://{PAGE}/activate/x?next=https%3A%2F%2Fevil.example",
    f"https://{PAGE}/activate/x?next=%2F%2Fevil.example",
    f"https://{PAGE}/activate/x?next=%252F%252Fevil.example",
    f"https://{PAGE}/activate/x?next=/%5Cevil.example",
    f"https://{PAGE}/activate/{'x' * 2000}",
    f"https://{PAGE}/ls/click?upn=x",
    f"https://{PAGE}/unsubscribe/verify",
    f"https://{PAGE}/privacy",
    f"https://{PAGE}/help/verify",
    "javascript:alert(1)",
    "https://[",
    "/activate/x",
    "",
])
def test_an_unsafe_or_other_address_is_no_link(address):
    assert _link([_linked(address)]) is None


@pytest.mark.parametrize("words", [
    "Unsubscribe", "Verify your email preferences", "Privacy policy: how we verify you", "Need help verifying?",
    "Deactivate my account",
])
def test_a_link_of_another_kind_is_not_chosen(words):
    assert _link([_linked(words=words)]) is None


@pytest.mark.parametrize(("address", "words", "yes"), [
    (f"https://{PAGE}/x/1", "Verify Account", True),
    (f"https://{PAGE}/x/1", "Activate", True),
    (f"https://{PAGE}/x/1", "<b>Confirm</b> your email", True),
    (LINK, "here", True),
    (f"https://{PAGE}/x/1", "View jobs", False),
])
def test_the_link_is_chosen_by_its_words_or_path(address, words, yes):
    assert _link([_linked(address, words)]) == (address if yes else None)


@pytest.mark.parametrize(("host", "link_host", "sender", "yes"), [
    ("careers-acme.icims.com", "careers-acme.icims.com", "x@talent.icims.com", True),
    ("careers-acme.icims.com", "login.icims.com", "x@talent.icims.com", True),
    ("careers-acme.icims.com", "click.icims.com", "x@talent.icims.com", False),
    ("careers-acme.icims.com", "url1234.icims.com", "x@talent.icims.com", False),
    ("careers-acme.icims.com", "boards.greenhouse.io", "x@talent.icims.com", False),
    ("wd5.myworkdaysite.com", "acme.wd5.myworkdayjobs.com", OTP, True),
    ("boards.greenhouse.io", "x.greenhouse-mail.io", "x@greenhouse-mail.io", False),
    ("careers.acme.com", "careers.acme.com", "x@acme.com", True),
    ("careers.acme.com", "login.acme.com", "x@acme.com", False),
    ("careers.acme.com", "careers.acme.com", OTP, False),
    ("careers.acme.co.uk", "other.co.uk", "x@acme.co.uk", False),
    (PAGE, PAGE, "Workday <x@workday.com.evil.example>", False),
    (PAGE, PAGE, "x@talent.icims.com", False),
])
def test_a_link_needs_the_pages_own_system_and_sender(host, link_host, sender, yes):
    address = f"https://{link_host}/verify/x"
    assert _link([_linked(address, sender=sender)], host) == (address if yes else None)


def test_two_links_give_none_and_a_repeated_one_counts_once():
    again = LINK.replace("made-up-token", "second-token")
    assert _link([_linked(more=f'<a href="{LINK}">Activate</a>')]) == LINK
    assert _link([_linked(more=f'<a href="{again}">Activate</a>')]) is None
    assert _link([_linked(), _linked(again, sender="x@myworkday.com")]) is None
    assert _link([_linked(again, minutes=5), _linked()]) == again
    assert _link([_linked(minutes=-1)]) is None


@pytest.mark.parametrize("body", [
    f"Click the link below to verify your account:\n\n{LINK}\n\nThanks",
    f"Welcome.\n\n<{LINK}>.\n\nPrivacy: https://{PAGE}/privacy",
])
def test_a_link_in_a_plain_email(body):
    assert _link([_email("Verify", body, OTP)]) == LINK


def test_the_line_before_a_plain_link_names_it():
    address = f"https://{PAGE}/x/1"
    assert _link([_email("Hello", f"Verify your account:\n\n{address}", OTP)]) == address
    assert _link([_email("Hello", f"Verify your account soon.\nSee our jobs:\n{address}", OTP)]) is None


async def test_the_route_answers_a_link_only_for_the_envelope(oauth, inbox, caplog):  # noqa: F811
    me, at = uuid.uuid4(), _now()
    caplog.set_level("DEBUG")
    inbox("m1", "Verify your candidate account", f"Verify your account: {LINK}", sender=OTP, at=at)
    async with _fake(me, _row(me)) as client:
        assert (await _ask(client, me)).json() == NOTHING | {"reason": "none"}
        answer = await _ask(client, me, wide=True)
        said = answer.json()
        assert datetime.datetime.fromisoformat(said.pop("at")) == at
        assert said == {"code": None, "sender": OTP, "for_page": True, "reason": "none", "link": LINK}
        assert answer.headers["cache-control"] == "no-store"
        inbox("m2", "Verify", CODE_BODY, sender=SENDER, at=at)
        said = (await _ask(client, me, wide=True)).json()
        assert (said["code"], said["link"]) == ("482913", None)
    assert "made-up-token" not in caplog.text
    assert not any(PAGE in str(one.url) for one in inbox.seen)


def test_an_html_email_keeps_its_links():
    markup = f'<p>Welcome</p><a\nhref="{LINK}&amp;a=b">Verify</a>'
    data = base64.urlsafe_b64encode(markup.encode()).decode()
    message = gmail_reading.parse({"id": "m1", "internalDate": str(int(SINCE.timestamp() * 1000)), "payload": {
        "headers": [{"name": "From", "value": OTP}], "parts": [
            {"mimeType": "text/plain", "body": {"data": base64.urlsafe_b64encode(b"Welcome").decode()}},
            {"mimeType": "text/html", "body": {"data": data}}]}})
    assert _link([message]) == f"{LINK}&a=b"


URL = f"https://{PAGE}/en-US/careers/login?token=x"
SENDER = "Acme <acme@myworkday.com>"
CODE_BODY = "Your verification code is 482913."
NOTHING = {"code": None, "sender": None, "at": None, "for_page": False, "link": None}


def _now() -> datetime.datetime:
    return datetime.datetime.now(datetime.UTC).replace(microsecond=0)


def _searches(inbox) -> list[str]:  # noqa: F811
    return [one.url.params["q"] for one in inbox.seen
            if str(one.url).split("?")[0] == gmail_reading.MESSAGES_URL]


class _Db:
    def __init__(self, row):
        self.row, self.commits = row, 0

    async def get(self, model, ident):
        return self.row if isinstance(self.row, model) else None

    async def execute(self, statement):
        return []

    async def commit(self):
        self.commits += 1

    async def refresh(self, row):
        pass


def _row(me: uuid.UUID, **values) -> GmailConnection:
    return GmailConnection(**{
        "applicant_id": me, "method": "oauth", "address": "sam@gmail.com", "secret": gmail.encrypt("rt"),
        "notify_submitted": True, "notify_needs_input": True, "notify_errors": True,
        "read_replies": False, "read_codes": True, "can_send": True, "can_read": True} | values)


def _fake(me: uuid.UUID, row: GmailConnection | None) -> httpx.AsyncClient:
    app.dependency_overrides[get_session] = lambda: _Db(row)
    return _client(me)


async def _ask(client, me, **body):
    return await client.post(
        f"/applicants/{me}/gmail/code", json={"url": URL, "since": _now().isoformat()} | body)


@pytest.mark.parametrize(("host", "domains"), [
    (PAGE, ("myworkday.com", "workday.com")),
    ("boards.greenhouse.io", ("greenhouse.io", "greenhouse-mail.io")),
    ("careers.acme.com", ("careers.acme.com", "acme.com")),
    ("localhost", ()),
    ("acme.com", ("acme.com",)),
    ("x.ai", ("x.ai",)),
    ("careers.hp.io", ("careers.hp.io", "hp.io")),
    ("acme.co.uk", ("acme.co.uk",)),
    ("jobs.acme.co.uk", ("jobs.acme.co.uk", "acme.co.uk")),
    ("jobs.acme.com.au", ("jobs.acme.com.au", "acme.com.au")),
    ("jobs.uni.ac.uk", ("jobs.uni.ac.uk", "uni.ac.uk")),
    ("co.uk", ()),
])
def test_the_mail_domains_of_a_page(host, domains):
    assert gmail_codes.mail_domains(host) == domains


@pytest.mark.parametrize("wide", [False, True])
async def test_look_searches_after_letting_go_of_the_database(oauth, inbox, wide):  # noqa: F811
    db = _Db(_row(uuid.uuid4()))
    inbox("m1", "Verify", CODE_BODY, sender=SENDER, at=_now())
    since = _now() - datetime.timedelta(minutes=1)
    found = await gmail_codes.look(db, db.row, PAGE, since, wide)
    assert (found.code, found.for_page, db.commits) == ("482913", True, 1)
    narrow = "" if wide else " from:(myworkday.com OR workday.com)"
    assert _searches(inbox) == [f"after:{int(since.timestamp())} -from:me -in:chats{narrow}"]


async def test_look_reads_nothing_for_a_host_no_mail_can_name(oauth, inbox):  # noqa: F811
    db = _Db(_row(uuid.uuid4()))
    assert await gmail_codes.look(db, db.row, "localhost", _now(), False) == "none"
    assert not inbox.seen


async def test_the_route_answers_the_code_or_why_not(oauth, inbox, caplog):  # noqa: F811
    me, at = uuid.uuid4(), _now()
    caplog.set_level("DEBUG")
    async with _fake(me, _row(me)) as client:
        assert (await _ask(client, me)).json() == NOTHING | {"reason": "none"}
        inbox("m1", "Verify", CODE_BODY, sender=SENDER, at=at)
        answer = await _ask(client, me, since=at.isoformat())
        assert answer.status_code == 200, answer.text
        assert answer.headers["cache-control"] == "no-store"
        said = answer.json()
        assert datetime.datetime.fromisoformat(said.pop("at")) == at
        assert said == {"code": "482913", "sender": SENDER, "for_page": True, "reason": None, "link": None}
        inbox("m2", "Verify", "Your verification code is 111111.", sender="x@workday.com", at=at)
        assert (await _ask(client, me, since=at.isoformat())).json() == NOTHING | {"reason": "several"}
    assert "482913" not in caplog.text


async def test_since_is_clamped(oauth, inbox):  # noqa: F811
    me = uuid.uuid4()
    inbox("m1", "Verify", CODE_BODY, sender=SENDER, at=_now() - datetime.timedelta(hours=1))
    async with _fake(me, _row(me)) as client:
        for since in (_now() - datetime.timedelta(days=1), "0001-01-01T00:00:00+14:00"):
            since = since if isinstance(since, str) else since.isoformat()
            assert (await _ask(client, me, since=since)).json() == NOTHING | {"reason": "none"}
        assert (await _ask(client, me, since="9999-12-31T23:59:59-14:00")).status_code == 200
    floor = int((_now() - datetime.timedelta(minutes=15)).timestamp())
    assert all(abs(int(one.split()[0].removeprefix("after:")) - floor) < 60 for one in _searches(inbox)[:2])


async def test_a_bad_request_reads_nothing(oauth, inbox):  # noqa: F811
    me = uuid.uuid4()
    async with _fake(me, _row(me)) as client:
        assert (await _ask(client, me, since="2026-12-28T12:00:00")).status_code == 422
        for url in ("http://example.com", "https://a.com) OR (b.com/", "not a link"):
            assert (await _ask(client, me, url=url)).status_code == 400, url
    assert not inbox.seen


@pytest.mark.parametrize("values", [None, {"read_codes": False, "read_replies": True}, {"method": "smtp"}])
async def test_no_row_switch_or_permission_reads_nothing(oauth, inbox, monkeypatch, values):  # noqa: F811
    me = uuid.uuid4()
    row = None if values is None else _row(me, **values)
    monkeypatch.setattr(routes.code_checks, "limit", 0)
    async with _fake(me, row) as client:
        answer = await _ask(client, me)
        assert answer.status_code == 409
        assert "Fill Verification Codes From Gmail" in answer.json()["detail"]
    assert not inbox.seen


@pytest.mark.parametrize(("values", "hosted", "said"), [
    ({}, False, "on"),
    ({"read_replies": True}, False, "on"),
    ({"read_codes": False, "read_replies": True}, False, "off"),
    ({"can_read": False}, False, "off"),
    ({"method": "smtp"}, False, "off"),
    (None, False, "off"),
    ({}, True, "on"),
    (None, True, "off"),
])
async def test_the_helper_says_whether_codes_are_on(oauth, inbox, monkeypatch, values, hosted, said):  # noqa: F811
    me = uuid.uuid4()
    row = None if values is None else _row(me, **values)
    profile = Applicant_Profile(
        id=me, email="sam@example.com", full_name="Sam Seeker", job_alerts_enabled=False, follow_up_days=0,
        notify_submitted=False, notify_needs_input=False, notify_errors=False)

    class Db(_Db):
        async def get(self, model, ident):
            assert ident == me
            return {GmailConnection: row, Applicant_Profile: profile}[model]

    async def answer(value):
        return value

    bank = Bank(entries=[], skills=[], sections=[])
    monkeypatch.setattr(get_settings(), "hireloop_hosted", hosted)
    monkeypatch.setattr(helper_routes.picked_resume, "pick", lambda *args: answer(None))
    monkeypatch.setattr(helper_routes.picked_resume, "bank_for", lambda *args: answer((bank, bank)))
    monkeypatch.setattr(helper_routes, "fetch_bank", lambda *args: answer({}))
    monkeypatch.setattr(helper_routes, "applied_companies", lambda *args: answer([]))
    monkeypatch.setattr(helper_routes.auto_apply_settings, "read", lambda *args: answer(AutoApplySettings()))
    async with _client(me) as client:
        app.dependency_overrides[get_session] = lambda: Db(row)
        told = await client.get("/autofill/me")
        assert told.status_code == 200, told.text
        assert told.json()["gmail_codes"] == said
        assert not inbox.seen
        assert ((await _ask(client, me)).status_code != 409) == (said == "on")


@pytest.mark.parametrize(("token", "line"), [
    (httpx.Response(400), "Google no longer accepts HireLoop's sign-in. Connect Gmail again."),
    (httpx.Response(200, json={"access_token": "at"}),
     "Gmail no longer lets HireLoop read. Turn it on again in Settings > Notifications."),
])
async def test_a_refusal_from_google_is_502(oauth, monkeypatch, token, line):  # noqa: F811
    me = uuid.uuid4()
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(
        lambda request: token if str(request.url) == gmail.GOOGLE_TOKEN_URL else httpx.Response(403))))
    async with _fake(me, _row(me)) as client:
        answer = await _ask(client, me)
    assert (answer.status_code, answer.json()["detail"]) == (502, line)


@pytest.mark.parametrize(("before", "read", "codes", "address", "after"), [
    ((False, False), False, True, "sam@gmail.com", (False, True)),
    ((False, True), True, False, "sam@gmail.com", (True, True)),
    ((True, False), False, True, "sam@gmail.com", (True, True)),
    ((True, True), False, False, "sam@gmail.com", (False, False)),
    ((True, False), False, True, "other@gmail.com", (False, True)),
])
async def test_a_reconnect_keeps_the_other_switch(oauth, inbox, before, read, codes, address, after):  # noqa: F811
    me = uuid.uuid4()
    db = _Db(_row(me, read_replies=before[0], read_codes=before[1]))
    row = await routes._save(db, me, "oauth", address, "rt", read=read, codes=codes)
    assert (row.read_replies, row.read_codes) == after


async def test_patch_needs_permission_and_touches_one_switch(oauth):  # noqa: F811
    me = uuid.uuid4()
    row = _row(me, read_codes=False, can_read=False)
    async with _fake(me, row) as client:
        async def patch(**body):
            return await client.patch(f"/applicants/{me}/gmail", json=body)

        assert (await patch(read_codes=True)).status_code == 409
        assert (await patch(read_codes=False)).status_code == 200
        row.can_read = row.read_replies = True
        assert (await patch(read_codes=True)).json()["read_codes"] is True
        assert (await patch(read_replies=False)).json()["read_codes"] is True
        row.read_replies = True
        assert (await patch(read_codes=False)).json()["read_replies"] is True


async def test_codes_turn_off_and_on_again_without_google(oauth):  # noqa: F811
    me = uuid.uuid4()
    async with _fake(me, _row(me)) as client:
        for on in (False, True):
            answer = await client.patch(f"/applicants/{me}/gmail", json={"read_codes": on})
            assert answer.status_code == 200, answer.text
            assert (answer.json()["read_codes"], answer.json()["can_read"]) == (on, True)


@pytest.mark.parametrize(("method", "address", "read", "codes", "after"), [
    ("oauth", "sam@gmail.com", False, True, True),
    ("oauth", "sam@gmail.com", True, False, True),
    ("oauth", "sam@gmail.com", False, False, False),
    ("smtp", "sam@gmail.com", False, False, False),
])
async def test_the_read_permission_follows_the_newest_sign_in(
    oauth, inbox, method, address, read, codes, after,  # noqa: F811
):
    me = uuid.uuid4()
    row = await routes._save(_Db(_row(me)), me, method, address, "rt", read=read, codes=codes)
    assert row.can_read is after


@pytest.mark.parametrize(("token", "search", "after"), [
    (httpx.Response(400), 200, False),
    (httpx.Response(200, json={"access_token": "at"}), 403, False),
    (httpx.Response(200, json={"access_token": "at"}), (403, "userRateLimitExceeded"), True),
    (httpx.Response(503), 200, True),
    (httpx.Response(200, json={"access_token": "at"}), 500, True),
])
async def test_only_a_lost_permission_asks_for_google_again(
    oauth, monkeypatch, token, search, after,  # noqa: F811
):
    me = uuid.uuid4()
    row = _row(me)
    code, reason = search if isinstance(search, tuple) else (search, "")
    refusal = {"error": {"errors": [{"reason": reason}]}}
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(
        lambda request: token if str(request.url) == gmail.GOOGLE_TOKEN_URL else httpx.Response(code, json=refusal))))
    async with _fake(me, row) as client:
        assert (await _ask(client, me)).status_code == 502
    assert row.can_read is after
    assert gmail_codes.setting(row) == ("on" if after else "off")


def test_asking_for_codes_asks_to_read(oauth):  # noqa: F811
    me = uuid.uuid4()
    url = gmail.oauth_url(me, codes=True)
    assert gmail.READ_SCOPE in httpx.URL(url).params["scope"]
    state = httpx.URL(url).params["state"]
    assert gmail.asks_for_codes(state) and not gmail.asks_to_read(state)
    assert not gmail.asks_for_codes(httpx.URL(gmail.oauth_url(me, read=True)).params["state"])


async def _connect(client, me, **params) -> None:
    url = (await client.get(f"/applicants/{me}/gmail/oauth/start", params=params)).json()["url"]
    body = {"state": httpx.URL(url).params["state"], "code": "c"}
    assert (await client.post(f"/applicants/{me}/gmail/oauth/complete", json=body)).status_code == 204


async def test_a_code_is_found_and_never_kept(database, oauth, inbox, caplog):  # noqa: F811
    me = await _seed(database)
    caplog.set_level("DEBUG")
    inbox("m1", "Verify", CODE_BODY, sender=SENDER, at=_now())
    async with _client(me) as client:
        await _connect(client, me, codes=True)
        answer = await _ask(client, me)
    assert (answer.status_code, answer.json()["code"]) == (200, "482913")
    assert answer.headers["cache-control"] == "no-store"
    assert "482913" not in caplog.text
    async with database() as session:
        assert await session.scalar(text("SELECT count(*) FROM application_events")) == 0


async def test_the_helper_follows_the_saved_switch(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    async with _client(me) as client:
        async def told():
            return (await client.get("/autofill/me")).json()["gmail_codes"]

        assert await told() == "off"
        await _connect(client, me, codes=True)
        assert await told() == "on"
        await client.patch(f"/applicants/{me}/gmail", json={"read_codes": False})
        assert await told() == "off"
    assert not _searches(inbox)


async def test_codes_off_reads_nothing(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    async with _client(me) as client:
        await _connect(client, me, read=True)
        assert (await _ask(client, me)).status_code == 409
    assert not _searches(inbox)


async def test_codes_do_not_turn_on_suggestions(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    async with _client(me) as client:
        await _connect(client, me, codes=True)
        said = (await client.get(f"/applicants/{me}/gmail")).json()
        assert (said["read_codes"], said["read_replies"]) == (True, False)
        async with database() as session:
            assert await gmail_reading.claim(session, datetime.timedelta(0), me) == []
        await _connect(client, me, read=True)
        said = (await client.get(f"/applicants/{me}/gmail")).json()
        assert (said["read_codes"], said["read_replies"]) == (True, True)


async def test_patch_turns_codes_on_only_with_permission(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    async with _client(me) as client:
        async def patch(value):
            return await client.patch(f"/applicants/{me}/gmail", json={"read_codes": value})

        await _connect(client, me)
        assert (await patch(True)).status_code == 409
        assert (await patch(False)).status_code == 200
        await _connect(client, me, read=True)
        assert (await patch(True)).json()["read_codes"] is True
        assert (await patch(False)).status_code == 200


async def test_an_app_password_never_reads_codes(database, key, inbox, monkeypatch):  # noqa: F811
    me = await _seed(database)
    monkeypatch.setattr(gmail, "_smtp_send", lambda *args: None)
    async with _client(me) as client:
        await client.put(f"/applicants/{me}/gmail/app-password",
                         json={"address": "sam@gmail.com", "app_password": "abcdabcdabcdabcd"})
        assert (await _ask(client, me)).status_code == 409
    assert not inbox.seen


async def test_checks_are_capped(oauth, inbox, database, monkeypatch):  # noqa: F811
    me = uuid.uuid4()
    monkeypatch.setattr(routes.code_checks, "limit", 2)
    async with _fake(me, _row(me)) as client:
        for _ in range(2):
            assert (await _ask(client, me)).status_code == 200
        answer = await _ask(client, me)
    assert answer.status_code == 429
    assert 0 < int(answer.headers["retry-after"]) <= 600


async def test_since_is_at_most_15_minutes_back(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    inbox("m1", "Verify", CODE_BODY, sender=SENDER, at=_now() - datetime.timedelta(hours=1))
    async with _client(me) as client:
        await _connect(client, me, codes=True)
        answer = await _ask(client, me, since=(_now() - datetime.timedelta(days=1)).isoformat())
    assert answer.json() == NOTHING | {"reason": "none"}


@pytest.mark.parametrize(("client", "hosted", "needed"), [(False, False, True), (True, False, False), (False, True, False)])
def test_only_a_self_hosted_server_with_no_google_client_offers_the_setup_prompt(monkeypatch, client, hosted, needed):
    monkeypatch.setattr(get_settings(), "hireloop_hosted", hosted)
    monkeypatch.setattr(gmail, "oauth_available", lambda: client)
    assert routes._status(None).setup_needed is needed


async def test_the_live_site_reads_codes_but_not_application_updates(oauth, inbox, monkeypatch):  # noqa: F811
    me = uuid.uuid4()
    monkeypatch.setattr(get_settings(), "hireloop_hosted", True)
    async with _fake(me, _row(me)) as client:
        seen = (await client.get(f"/applicants/{me}/gmail")).json()
        assert (seen["oauth_available"], seen["read_available"], seen["setup_needed"]) == (True, False, False)
        assert (await client.get(f"/applicants/{me}/gmail/oauth/start?codes=true")).status_code == 200
        assert (await client.get(f"/applicants/{me}/gmail/oauth/start?read=true")).status_code == 503
        assert (await _ask(client, me)).status_code == 200
    assert inbox.seen


async def test_a_server_with_no_google_client_never_reads_codes(oauth, inbox, monkeypatch):  # noqa: F811
    me = uuid.uuid4()
    monkeypatch.setattr(get_settings(), "google_oauth_client_id", "")
    async with _fake(me, _row(me)) as client:
        assert (await _ask(client, me)).status_code == 409
        assert (await client.get(f"/applicants/{me}/gmail/oauth/start?codes=true")).status_code == 503
    assert not inbox.seen


def test_a_company_that_writes_from_its_own_address_is_read_once_it_is_tracked():
    job = gmail_reading.Tracked(
        job_id=uuid.uuid4(), company="Acme", title="Analyst", domain="acme.com",
        stage=application_stage.saved, since=SINCE)
    sent = _email(
        "Acme Careers - Confirm Your Identity", "You must confirm your identity using the one-time pass code: 482913",
        "acmecareers@people.acme.com <noreply@people.acme.com>")
    page = "abcd.fa.us2.oraclecloud.com"
    found = gmail_codes.pick([sent], page, SINCE, [job])
    assert (found.code, found.for_page) == ("482913", False)
    assert gmail_codes.pick([sent], page, SINCE, []) == "none"


ORACLE = "eofe.fa.us2.oraclecloud.com"
ORACLE_PAGE = f"https://{ORACLE}/hcmUI/CandidateExperience/en/sites/CX_1/job/123/apply/email"
BNY_SENDER = "BNY <noreply@people.bny.com>"


def _tracked_at(url: str, company: str = "BNY", domain: str = "bny.com") -> gmail_reading.Tracked:
    return gmail_reading.Tracked(
        uuid.uuid4(), company, "Analyst", domain, application_stage.saved, SINCE, url)


def _posting(host: str = ORACLE, site: str = "CX_1") -> str:
    return f"https://{host}/hcmUI/CandidateExperience/en/sites/{site}/job/9"


def _read(page: str, jobs: list[gmail_reading.Tracked], sender: str = BNY_SENDER):
    host = page.split("/")[2]
    return gmail_codes.pick([_coded("482913", sender)], host, SINCE, None, gmail_codes.page_jobs(jobs, page))


def test_oracle_mail_from_the_tracked_company_of_this_page_is_for_the_page():
    found = _read(ORACLE_PAGE, [_tracked_at(_posting())])
    assert (found.code, found.for_page) == ("482913", True)


def test_a_posting_link_with_no_site_matches_by_host():
    found = _read(ORACLE_PAGE, [_tracked_at(f"https://{ORACLE}/job/9")])
    assert found.for_page is True


@pytest.mark.parametrize(("page", "jobs"), [
    (ORACLE_PAGE.replace(ORACLE, "evil.fa.us2.oraclecloud.com"), [_tracked_at(_posting())]),
    (ORACLE_PAGE.replace(ORACLE, f"{ORACLE}.evil.example"), [_tracked_at(_posting(f"{ORACLE}.evil.example"))]),
    (ORACLE_PAGE, [_tracked_at(_posting(site="CX_2"))]),
    (ORACLE_PAGE, [_tracked_at(_posting("other.fa.us2.oraclecloud.com"))]),
    (ORACLE_PAGE, [_tracked_at(_posting(), "Acme", "acme.com")]),
    (ORACLE_PAGE, [_tracked_at(_posting()), _tracked_at(_posting(), "Acme", "acme.com")]),
    (ORACLE_PAGE, [_tracked_at("")]),
    (ORACLE_PAGE, []),
])
def test_oracle_mail_is_not_for_any_other_page_or_company(page, jobs):
    assert _read(page, jobs) == "none"


def test_wide_still_shows_another_tracked_companys_code_without_calling_it_for_the_page():
    jobs = [_tracked_at(_posting(site="CX_2"))]
    found = gmail_codes.pick(
        [_coded("482913", BNY_SENDER)], ORACLE, SINCE, jobs, gmail_codes.page_jobs(jobs, ORACLE_PAGE))
    assert (found.code, found.for_page) == ("482913", False)


@pytest.mark.parametrize(("jobs", "narrowed"), [([_tracked_at(_posting())], False), ([_tracked_at(_posting(site="CX_2"))], True)])
async def test_the_automatic_look_drops_the_sender_filter_only_for_a_tracked_oracle_page(monkeypatch, key, jobs, narrowed):  # noqa: F811
    seen = []

    async def tracked(db, applicant_id):
        return jobs

    async def messages(token, since, known, query="", most=0):
        seen.append(query)
        yield _coded("482913", BNY_SENDER)

    async def token(refresh):
        return "token"

    monkeypatch.setattr(gmail_reading, "_tracked", tracked)
    monkeypatch.setattr(gmail_reading, "_new_messages", messages)
    monkeypatch.setattr(gmail, "access_token", token)
    monkeypatch.setattr(gmail, "decrypt", lambda secret: secret)
    row = _row(uuid.uuid4())
    found = await gmail_codes.look(_Db(row), row, ORACLE, SINCE, False, ORACLE_PAGE)
    assert ("from:(" in seen[0]) is narrowed
    assert found == "none" if narrowed else found.for_page is True


async def test_an_oracle_page_is_matched_by_the_tracked_posting(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    async with database() as session:
        job = await session.scalar(text(
            "INSERT INTO job_postings (id, title, status, company_name, apply_url)"
            " VALUES (gen_random_uuid(), 'Analyst', 'published', 'BNY', :url) RETURNING id"), {"url": _posting()})
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id, stage) VALUES (:a, :j, 'queued')"),
            {"a": me, "j": job})
        await session.commit()
    inbox("m1", "Confirm Your Identity", CODE_BODY, sender=BNY_SENDER, at=_now())
    async with _client(me) as client:
        await _connect(client, me, codes=True)
        here = await _ask(client, me, url=ORACLE_PAGE)
        elsewhere = await _ask(client, me, url=ORACLE_PAGE.replace("CX_1", "CX_2"))
    assert (here.json()["code"], here.json()["for_page"]) == ("482913", True)
    assert elsewhere.json()["code"] is None


@pytest.mark.parametrize(("company", "domain", "sender"), [
    ("BNY", None, "x@people.bny.com"),
    ("BNY Mellon", None, "x@people.bny.com"),
    ("BNY Mellon, Inc.", None, "x@bnymellon.com"),
    ("Acme Widgets", "acmew.example", "x@mail.acmew.example"),
    ("First Solar", None, "x@firstsolar.example"),
    ("BNY", None, "BNY Careers <x@other.example>"),
])
def test_the_pages_company_is_known_by_its_sender(company, domain, sender):
    found = _read(ORACLE_PAGE, [_tracked_at(_posting(), company, domain)], sender)
    assert found.for_page is True


@pytest.mark.parametrize(("company", "sender"), [
    ("First Solar", "x@first.example"),
    ("New York Life", "x@new.example"),
    ("BNY", "x@other.example"),
    ("BNY", "x@bny.greenhouse-mail.io"),
    ("BNY", "BNY <x@talent.icims.com>"),
    ("BNY", "BNY <bny@gmail.com>"),
    ("Outlook", "x@outlook.com"),
    ("Com", "x@other.com"),
    ("GE", "x@ge.example"),
])
def test_another_senders_mail_is_not_from_the_pages_company(company, sender):
    assert _read(ORACLE_PAGE, [_tracked_at(_posting(), company, None)], sender) == "none"


def test_a_company_named_only_in_the_subject_is_offered_but_not_for_the_page():
    jobs = [_tracked_at(_posting(), "BNY", None)]
    message = _email("Your BNY code", CODE_BODY, "x@other.example")
    here = gmail_codes.page_jobs(jobs, ORACLE_PAGE)
    assert gmail_codes.pick([message], ORACLE, SINCE, None, here) == "none"
    found = gmail_codes.pick([message], ORACLE, SINCE, jobs, here)
    assert (found.code, found.for_page) == ("482913", False)
