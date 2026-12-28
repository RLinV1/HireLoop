import base64
import datetime
import uuid

import httpx
import jwt
import pytest
from sqlalchemy import text

from app.models.dto import application_event_kind as kind
from app.models.dto import application_stage as stages
from app.models.gmail_connection import GmailConnection
from app.services import gmail, gmail_reading
from app.services.gmail_reading import Email, Tracked
from tests.test_gmail import _client, _seed, key, oauth  # noqa: F401
from tests.test_saved_jobs import _seed_posting

pytestmark = pytest.mark.anyio

NOW = datetime.datetime(2026, 12, 20, 15, tzinfo=datetime.UTC)


def _email(subject: str, body: str = "", sender: str = "Acme Recruiting <no-reply@us.greenhouse-mail.io>") -> Email:
    return Email(id="m1", sender=sender, subject=subject, body=body, at=NOW)


def _job(company: str, title: str = "Engineer", domain: str | None = None, stage: stages = stages.applied,
         since: datetime.datetime = NOW) -> Tracked:
    return Tracked(job_id=uuid.uuid4(), company=company, title=title, domain=domain, stage=stage, since=since)


@pytest.mark.parametrize(("body", "expected"), [
    ("Thank you for applying to Acme! We have received your application.", kind.confirmation),
    ("Thanks for applying. If you are not selected for this position, keep an eye on our jobs page.",
     kind.confirmation),
    ("Thanks for applying. If your skills match, we would like to schedule an interview.", kind.confirmation),
    ("Thank you for your interest in Acme. We have decided to move forward with other candidates.", kind.rejection),
    ("Thank you for applying. Unfortunately, we will not be moving forward with your application.", kind.rejection),
    ("Thank you for applying. We’re not able to move\r\nforward with you at this time.", kind.rejection),
    ("The position has been filled.", kind.rejection),
    ("Thank you for applying. We have decided not to move forward with your application.", kind.rejection),
    ("Thank you for applying. We have decided not to proceed with your application.", kind.rejection),
    ("Thank you for applying. We are unable to move forward with your candidacy.", kind.rejection),
    ("Thank you for applying. We cannot move forward with you.", kind.rejection),
    ("Thank you for applying. We won't be moving forward with your application.", kind.rejection),
    ("Thank you for applying. You weren't selected for this role.", kind.rejection),
    ("Your application was not selected.", kind.rejection),
    ("Thanks for applying. Candidates not selected for an interview will not be contacted.", kind.confirmation),
    ("Thanks for applying. You have not selected a time.", kind.confirmation),
    ("Thanks for applying. We accept applications until the position is filled.", kind.confirmation),
    ("Thanks for applying. We are not able to move forward until you complete the form.", kind.confirmation),
    ("Thanks for applying! We would like to schedule an interview with you.", None),
    ("We are excited to move forward with you.", None),
    ("New jobs for you: Engineer at Acme.", None),
    ("Sounds good!\n\nOn Mon, Dec 1, 2026 at 9:00 AM Acme wrote:\n> We received your application.", None),
])
def test_what_an_email_says(body, expected):
    found = gmail_reading.classify(_email("Your application to Acme", body))
    assert (found[0] if found else None) == expected


def test_a_suggestion_shows_only_the_sentence_that_decided_it():
    body = "Hi Sam. We have decided to pursue other candidates. Your code is 123456."
    assert gmail_reading.classify(_email("Update", body)) == (
        kind.rejection, "We have decided to pursue other candidates.")


def test_an_email_is_matched_to_one_application():
    acme, other = _job("Acme, Inc."), _job("Globex")
    assert gmail_reading.match(_email("Your application"), [acme, other]) == acme
    assert gmail_reading.match(_email("Hello", sender="Jobs <hr@mail.globex.com>"), [
        acme, _job("Globex Corporation Holdings", domain="globex.com")]) is not None
    assert gmail_reading.match(_email("Hello", sender="Jobs <hr@notglobex.com>"), [
        _job("Zed", domain="globex.com")]) is None
    assert gmail_reading.match(_email("Thank you for applying to Acmeville", sender="x@y.com"), [acme]) is None


def test_two_jobs_at_one_company_need_the_title():
    web, data = _job("Acme", "Web Engineer"), _job("Acme", "Data Engineer")
    assert gmail_reading.match(_email("Your application: Data Engineer"), [web, data]) == data
    assert gmail_reading.match(_email("Your application"), [web, data]) is None


def test_a_longer_company_name_is_another_company():
    scale = _job("Scale")
    for subject in ("Thank you for applying to Scale AI", "Scale AI: your application"):
        assert gmail_reading.match(_email(subject, sender="x@y.com"), [scale]) is None
    for subject in ("Thank you for applying to Scale!", "Your Scale Application", "Scale has your application"):
        assert gmail_reading.match(_email(subject, sender="x@y.com"), [scale]) == scale


def test_a_hiring_systems_own_address_names_no_company():
    ashby = _job("Ashby", domain="ashbyhq.com")
    assert gmail_reading.match(_email("Your application", sender="Acme <no-reply@ashbyhq.com>"), [ashby]) is None


def test_an_email_older_than_the_application_is_about_another_one():
    def fits(what, stage, days):
        return gmail_reading.fits(what, _email(""), _job("Acme", stage=stage, since=NOW + datetime.timedelta(days=days)))

    assert fits(kind.rejection, stages.applied, -3) and fits(kind.confirmation, stages.in_progress, 0)
    assert not fits(kind.rejection, stages.applied, 3)
    assert not fits(kind.rejection, stages.saved, -3)
    assert not fits(kind.confirmation, stages.saved, 3)


def test_an_email_is_read_from_its_plain_text_or_html():
    def data(words: str) -> dict:
        return {"data": base64.urlsafe_b64encode(words.encode()).decode().rstrip("=")}

    headers = [{"name": "from", "value": "a@b.com"}, {"name": "Subject", "value": "Hi"}]
    html = {"mimeType": "text/html", "body": data("<style>p{}</style><p>We received&nbsp;your <b>application</b>.</p>")}
    plain = {"mimeType": "text/plain", "body": data("We received your application.")}
    base = {"id": "m1", "internalDate": "1797778800000"}
    one = gmail_reading.parse(base | {"payload": {"mimeType": "multipart/alternative", "headers": headers,
                                                  "parts": [html, plain]}})
    assert (one.sender, one.subject, one.body) == ("a@b.com", "Hi", "We received your application.")
    two = gmail_reading.parse(base | {"payload": html | {"headers": headers}})
    assert " ".join(two.body.split()) == "We received your application."
    assert gmail_reading.parse({"id": "m1"}) is None


def test_only_the_reading_consent_asks_to_read(oauth):  # noqa: F811
    me = uuid.uuid4()
    assert "gmail.readonly" not in gmail.oauth_url(me)
    url = gmail.oauth_url(me, read=True)
    assert "gmail.readonly" in url
    state = httpx.URL(url).params["state"]
    assert gmail.read_state(state) == me and gmail.asks_to_read(state)
    assert not gmail.asks_to_read(httpx.URL(gmail.oauth_url(me)).params["state"])


@pytest.fixture
def inbox(monkeypatch):
    messages: dict[str, dict] = {}
    seen: list[httpx.Request] = []
    id_token = jwt.encode(
        {"email": "sam@gmail.com", "email_verified": True, "aud": "client-id", "iss": "https://accounts.google.com"},
        "a-test-key-long-enough-for-hs256-x", algorithm="HS256")

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        path = str(request.url).split("?")[0]
        if path == gmail.GOOGLE_TOKEN_URL:
            return httpx.Response(200, json={
                "access_token": "at", "refresh_token": "rt", "id_token": id_token,
                "scope": "openid email https://www.googleapis.com/auth/gmail.send"
                         " https://www.googleapis.com/auth/gmail.readonly"})
        if path == gmail_reading.MESSAGES_URL:
            return httpx.Response(200, json={"messages": [{"id": one} for one in messages]})
        if path.startswith(gmail_reading.MESSAGES_URL):
            return httpx.Response(200, json=messages[path.rsplit("/", 1)[1]])
        return httpx.Response(200)

    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))

    def put(one: str, subject: str, body: str, sender: str = "Acme <no-reply@greenhouse.io>",
            at: datetime.datetime = NOW) -> None:
        messages[one] = {"id": one, "internalDate": str(int(at.timestamp() * 1000)), "payload": {
            "mimeType": "text/plain", "body": {"data": base64.urlsafe_b64encode(body.encode()).decode()},
            "headers": [{"name": "From", "value": sender},
                        {"name": "Subject", "value": subject}]}}

    put.seen = seen
    return put


async def _track(database, me, stage: str) -> str:
    job, day = await _seed_posting(database), NOW - datetime.timedelta(days=5)
    async with database() as session:
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id, stage, created_at, applied_at)"
                 " VALUES (:a, :j, :s, :t, :p)"),
            {"a": me, "j": job, "s": stage, "t": day,
             "p": day if stage == "applied" else None})
        await session.commit()
    return job


async def _connect(client, me) -> None:
    url = (await client.get(f"/applicants/{me}/gmail/oauth/start", params={"read": True})).json()["url"]
    body = {"state": httpx.URL(url).params["state"], "code": "c"}
    assert (await client.post(f"/applicants/{me}/gmail/oauth/complete", json=body)).status_code == 204


async def test_a_rejection_is_suggested_once_and_moves_the_job_only_when_accepted(
    database, oauth, inbox,  # noqa: F811
):
    me = await _seed(database)
    job = await _track(database, me, "applied")
    inbox("m1", "Your application to Acme", "We have decided to pursue other candidates. Bye.")
    async with _client(me) as client:
        await _connect(client, me)
        assert (await client.get(f"/applicants/{me}/gmail")).json()["read_replies"] is True
        assert (await client.post(f"/applicants/{me}/gmail/check")).json() == {"found": 1, "error": None}
        assert (await client.post(f"/applicants/{me}/gmail/check")).status_code == 429
        async with database() as session:
            row = await session.get(GmailConnection, me)
            assert await gmail_reading.check(session, row) == 0

        [event] = (await client.get(f"/applicants/{me}/events", params={"status": "proposed"})).json()
        assert (event["job_id"], event["kind"], event["title"], event["note"], event["sender"]) == (
            job, "rejection", "Your application to Acme", "We have decided to pursue other candidates.",
            "Acme <no-reply@greenhouse.io>")
        async with database() as session:
            assert await session.scalar(text("SELECT stage FROM job_applications WHERE job_id = :j"), {"j": job}) \
                == "applied"
        accepted = await client.post(f"/applicants/{me}/events/{event['id']}/accept", json={"job_id": None})
        assert accepted.status_code == 200
        assert accepted.json()["stage"] == "rejected"


async def test_a_confirmation_suggests_applied_on_the_day_it_came(database, oauth, inbox):  # noqa: F811
    me = await _seed(database)
    job = await _track(database, me, "in_progress")
    inbox("m1", "Thank you for applying to Acme", "We have received your application.")
    async with _client(me) as client:
        await _connect(client, me)
        await client.post(f"/applicants/{me}/gmail/check")
        [event] = (await client.get(f"/applicants/{me}/events", params={"status": "proposed"})).json()
        accepted = await client.post(f"/applicants/{me}/events/{event['id']}/accept", json={"job_id": None})
        assert accepted.json()["stage"] == "applied"
    async with database() as session:
        assert await session.scalar(text("SELECT applied_at FROM job_applications WHERE job_id = :j"), {"j": job}) \
            == NOW


async def test_nothing_is_read_until_it_is_turned_on_and_disconnect_forgets(
    database, oauth, inbox,  # noqa: F811
):
    me = await _seed(database)
    await _track(database, me, "applied")
    inbox("m1", "Your application to Acme", "We have decided to pursue other candidates.")
    async with _client(me) as client:
        assert (await client.post(f"/applicants/{me}/gmail/check")).status_code == 409
        url = (await client.get(f"/applicants/{me}/gmail/oauth/start")).json()["url"]
        body = {"state": httpx.URL(url).params["state"], "code": "c"}
        await client.post(f"/applicants/{me}/gmail/oauth/complete", json=body)
        assert (await client.post(f"/applicants/{me}/gmail/check")).status_code == 409
        assert (await client.patch(f"/applicants/{me}/gmail", json={"read_replies": True})).status_code == 422
        assert not any(str(r.url).startswith(gmail_reading.MESSAGES_URL) for r in inbox.seen)

        await _connect(client, me)
        assert not any(str(r.url) == gmail.GOOGLE_REVOKE_URL for r in inbox.seen)
        await client.post(f"/applicants/{me}/gmail/check")
        off = await client.patch(f"/applicants/{me}/gmail", json={"read_replies": False})
        assert off.json()["read_replies"] is False
        await client.delete(f"/applicants/{me}/gmail")
        assert (await client.get(f"/applicants/{me}/events", params={"status": "proposed"})).json() == []
