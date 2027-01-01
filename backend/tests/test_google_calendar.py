import datetime
import json
import uuid
from types import SimpleNamespace

import httpx
import pytest

from app.config import get_settings
from app.services import gmail
from app.services import google_calendar as gcal
from tests.test_gmail import _clear_overrides, _client, _seed, key, oauth  # noqa: F401

pytestmark = pytest.mark.anyio

TODAY = datetime.date(2026, 12, 31)
JOB = uuid.UUID(int=7)


def _app(**over):
    return SimpleNamespace(**{
        "job_id": JOB, "company": "Stripe", "title": "Engineer", "stage": "saved", "applied_at": None,
        "apply_by": None, "offer": None} | over)


def _event(**over):
    return SimpleNamespace(**{
        "id": uuid.UUID(int=9), "job_id": JOB, "kind": "interview", "title": "Technical Interview",
        "at": datetime.datetime(2027, 1, 4, 19, tzinfo=datetime.UTC), "ends_at": None, "on_day": None,
        "note": None, "meeting_url": None} | over)


def _entries(apps=(), events=(), synced=()):
    return gcal.entries(list(apps), list(events), set(synced), TODAY)


def test_an_interview_keeps_its_time_link_and_note():
    entry, = _entries([_app()], [_event(note="Bring ID", meeting_url="https://meet.example.com/x")]).values()
    assert entry["summary"] == "Technical Interview: Engineer at Stripe"
    assert entry["start"] == {"dateTime": "2027-01-04T19:00:00+00:00"}
    assert entry["end"] == {"dateTime": "2027-01-04T20:00:00+00:00"}
    assert entry["location"] == "https://meet.example.com/x"
    assert "Bring ID" in entry["description"]
    assert f"/applications/{JOB}" in entry["description"]


def test_a_due_day_is_all_day_and_ends_the_next_day():
    entry, = _entries([_app()], [_event(kind="assessment", at=None, on_day=datetime.date(2027, 1, 31))]).values()
    assert entry["start"] == {"date": "2027-01-31"}
    assert entry["end"] == {"date": "2027-02-01"}
    assert entry["transparency"] == "transparent"


def test_apply_by_leaves_once_applied_and_answer_by_needs_an_offer():
    day = datetime.date(2027, 1, 9)
    assert [e["summary"] for e in _entries([_app(apply_by=day)]).values()] == ["Apply By: Engineer at Stripe"]
    assert not _entries([_app(apply_by=day, applied_at=datetime.datetime.now(datetime.UTC))])
    offer = {"answer_by": "2027-01-20"}
    assert [e["summary"] for e in _entries([_app(stage="offer", offer=offer)]).values()] == [
        "Answer By: Engineer at Stripe"]
    assert not _entries([_app(stage="rejected", offer=offer)])


def test_a_past_date_is_kept_but_never_added():
    past = _event(at=datetime.datetime(2026, 12, 1, 19, tzinfo=datetime.UTC))
    assert not _entries([_app()], [past])
    assert len(_entries([_app()], [past], synced={past.id.hex})) == 1


def test_an_event_with_no_application_is_left_out():
    assert not _entries([], [_event()])


def test_every_id_is_one_google_takes():
    day = datetime.date(2027, 1, 9)
    ids = set(_entries([_app(apply_by=day, stage="offer", offer={"answer_by": "2027-01-20"})], [_event()]))
    assert len(ids) == 3
    assert all(5 <= len(i) <= 1024 and set(i) <= set("abcdefghijklmnopqrstuv0123456789") for i in ids)


class Google:
    def __init__(self, calendar=True):
        self.calls: list[tuple[str, str]] = []
        self.events: dict[str, dict] = {}
        self.calendar = calendar
        self.refuse: dict[str, int] = {}

    def __call__(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.calls.append((request.method, path))
        if str(request.url) == gmail.GOOGLE_TOKEN_URL:
            status = self.refuse.get("token", 200)
            return httpx.Response(status, json={"access_token": "at"})
        if str(request.url) == gmail.GOOGLE_REVOKE_URL:
            return httpx.Response(200)
        if path == "/calendar/v3/calendars":
            self.calendar = True
            return httpx.Response(200, json={"id": "cal@group"})
        if not self.calendar:
            return httpx.Response(404)
        if path == "/calendar/v3/calendars/cal@group":
            self.calendar = False
            return httpx.Response(204)
        if "events" in self.refuse:
            return httpx.Response(self.refuse["events"])
        event_id = path.rsplit("/", 1)[-1]
        if request.method == "POST":
            body = json.loads(request.content)
            if body["id"] in self.events:
                return httpx.Response(409)
            self.events[body["id"]] = body
            return httpx.Response(200, json=body)
        if event_id not in self.events:
            return httpx.Response(404)
        if request.method == "DELETE":
            del self.events[event_id]
            return httpx.Response(204)
        self.events[event_id] = json.loads(request.content)
        return httpx.Response(200, json={})

    def writes(self):
        return [m for m, p in self.calls if "/events" in p]


@pytest.fixture
def google(monkeypatch):
    fake = Google()
    monkeypatch.setattr(gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake)))
    monkeypatch.setattr(get_settings(), "google_calendar_enabled", True)
    return fake


async def _send(wanted, synced):
    async with gmail._http() as client:
        return await gcal.send(client, "at", "cal@group", wanted, synced)


async def test_only_differences_are_sent(google):
    wanted = _entries([_app()], [_event()])
    synced, error = await _send(wanted, {})
    assert error is None and google.writes() == ["POST"]
    google.calls.clear()
    assert gcal.changes(wanted, synced) == []
    moved = _entries([_app()], [_event(at=datetime.datetime(2027, 1, 5, 19, tzinfo=datetime.UTC))])
    synced, _ = await _send(moved, synced)
    assert google.writes() == ["PUT"] and len(google.events) == 1
    synced, _ = await _send({}, synced)
    assert synced == {} and google.events == {}


async def test_an_event_google_already_has_is_updated_not_doubled(google):
    wanted = _entries([_app()], [_event()])
    await _send(wanted, {})
    synced, error = await _send(wanted, {})
    assert error is None and len(synced) == 1 and len(google.events) == 1


async def test_an_event_deleted_in_google_comes_back_only_when_it_changes(google):
    wanted = _entries([_app()], [_event()])
    synced, _ = await _send(wanted, {})
    google.events.clear()
    assert gcal.changes(wanted, synced) == []
    moved = _entries([_app()], [_event(title="Final Interview")])
    _, error = await _send(moved, synced)
    assert error is None and len(google.events) == 1


async def test_a_refusal_keeps_what_was_sent(google):
    wanted = _entries([_app(apply_by=datetime.date(2027, 1, 9))], [_event()])
    google.refuse["events"] = 403
    synced, error = await _send(wanted, {})
    assert synced == {} and "403" in error


async def test_a_deleted_calendar_is_noticed(google):
    google.calendar = False
    with pytest.raises(gcal.CalendarGone):
        await _send(_entries([_app()], [_event()]), {})


def test_the_consent_page_asks_only_for_its_own_calendars(oauth, monkeypatch):  # noqa: F811
    monkeypatch.setattr(get_settings(), "google_calendar_enabled", True)
    query = httpx.URL(gcal.oauth_url(JOB)).params
    assert query["scope"] == f"openid email {gcal.SCOPE}"
    assert gcal.read_state(query["state"]) == JOB
    with pytest.raises(gmail.GmailRefused):
        gmail.read_state(query["state"])
    with pytest.raises(gmail.GmailRefused):
        gcal.read_state(httpx.URL(gmail.oauth_url(JOB)).params["state"])


def test_it_is_off_until_the_operator_turns_it_on(oauth):  # noqa: F811
    assert gcal.available() is False
    with pytest.raises(gmail.GmailNotConfigured):
        gcal.oauth_url(JOB)


def _token_reply(google, address="Sam@Gmail.com", scope=None):
    import jwt

    id_token = jwt.encode(
        {"email": address, "email_verified": True, "aud": "client-id", "iss": "https://accounts.google.com"},
        "a-test-key-long-enough-for-hs256-x", algorithm="HS256")
    plain = google.__call__

    def reply(request):
        if str(request.url) == gmail.GOOGLE_TOKEN_URL and b"authorization_code" in request.content:
            return httpx.Response(200, json={
                "access_token": "at", "refresh_token": "rt-secret", "id_token": id_token,
                "scope": scope or f"openid email {gcal.SCOPE}"})
        return plain(request)

    return reply


async def _connect(client, me):
    url = (await client.get(f"/applicants/{me}/calendar/oauth/start")).json()["url"]
    return await client.post(
        f"/applicants/{me}/calendar/oauth/complete", json={"state": httpx.URL(url).params["state"], "code": "c"})


@pytest.fixture
def signed(monkeypatch, google):
    monkeypatch.setattr(
        gmail, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(_token_reply(google))))
    return google


async def test_the_callback_sends_each_sign_in_to_its_own_page(oauth, monkeypatch):  # noqa: F811
    monkeypatch.setattr(get_settings(), "google_calendar_enabled", True)
    async with _client(JOB) as client:
        for url, page in ((gcal.oauth_url(JOB), "integrations/calendar-finish"),
                          (gmail.oauth_url(JOB), "notifications/gmail-finish")):
            reply = await client.get(
                "/gmail/oauth/callback", params={"state": httpx.URL(url).params["state"], "code": "c"})
            assert f"/settings/{page}?" in reply.headers["location"]


async def _booked(database, me):
    from sqlalchemy import text

    from tests.test_gmail_reading import _track

    job = await _track(database, me, "applied")
    event, at = uuid.uuid4(), datetime.datetime.now(datetime.UTC) + datetime.timedelta(days=3)
    async with database() as session:
        for source, event_id in (("manual", event), ("gmail", uuid.uuid4())):
            await session.execute(
                text("INSERT INTO application_events (id, applicant_id, job_id, kind, status, source, title, at)"
                     " VALUES (:i, :a, :j, 'interview', 'accepted', :s, 'Technical Interview', :t)"),
                {"i": event_id, "a": me, "j": job, "s": source, "t": at})
        await session.commit()
    return event


async def test_connect_sync_and_disconnect(database, oauth, signed):  # noqa: F811
    from sqlalchemy import text

    from app.models.calendar_connection import CalendarConnection

    me = await _seed(database)
    event = await _booked(database, me)
    async with _client(me) as client:
        assert (await _connect(client, me)).status_code == 204
        status = (await client.get(f"/applicants/{me}/calendar")).json()
        assert status == {
            "available": True, "connected": True, "address": "sam@gmail.com", "needs_sign_in": False,
            "last_error": None}
        async with database() as session:
            assert await gcal.claim(session) == me
            assert await gcal.claim(session) is None
        await gcal.sync(me)
        assert list(signed.events) == [event.hex]
        signed.calls.clear()
        await gcal.sync(me)
        assert signed.calls == []
        async with database() as session:
            row = await session.get(CalendarConnection, me)
            assert "rt-secret" not in row.secret and row.calendar_id == "cal@group"
            await session.execute(text("DELETE FROM application_events WHERE id = :i"), {"i": event})
            await session.commit()
        await gcal.sync(me)
        assert signed.events == {}
        signed.calls.clear()
        assert (await client.delete(f"/applicants/{me}/calendar")).json() == {"calendar_removed": True}
        assert signed.calendar is False
        assert ("POST", "/revoke") in signed.calls
        assert (await client.get(f"/applicants/{me}/calendar")).json()["connected"] is False


async def test_a_calendar_deleted_in_google_is_made_again(database, oauth, signed):  # noqa: F811
    me = await _seed(database)
    await _booked(database, me)
    async with _client(me) as client:
        await _connect(client, me)
        await gcal.sync(me)
        signed.calendar = False
        signed.events.clear()
        await _booked(database, me)
        await gcal.sync(me)
        await gcal.sync(me)
        assert signed.calendar is True and len(signed.events) == 2


async def test_a_lost_sign_in_stops_and_asks_again(database, oauth, signed):  # noqa: F811
    me = await _seed(database)
    await _booked(database, me)
    async with _client(me) as client:
        await _connect(client, me)
        signed.refuse["token"] = 400
        await gcal.sync(me)
        status = (await client.get(f"/applicants/{me}/calendar")).json()
        assert status["needs_sign_in"] is True and status["last_error"] == gcal.LOST
        async with database() as session:
            assert await gcal.claim(session) is None
        del signed.refuse["token"]
        await _connect(client, me)
        await gcal.sync(me)
        assert len(signed.events) == 1


async def test_disconnecting_one_leaves_the_other_working(database, oauth, signed):  # noqa: F811
    from app.models.gmail_connection import GmailConnection

    me = await _seed(database)
    async with _client(me) as client:
        for path in ("calendar", "gmail"):
            async with database() as session:
                session.add(GmailConnection(
                    applicant_id=me, method="oauth", address="sam@gmail.com", secret=gmail.encrypt("rt")))
                await session.commit()
            await _connect(client, me)
            signed.calls.clear()
            await client.delete(f"/applicants/{me}/{path}")
            assert ("POST", "/revoke") not in signed.calls
            other = "gmail" if path == "calendar" else "calendar"
            await client.delete(f"/applicants/{me}/{other}")
            assert ("POST", "/revoke") in signed.calls


async def test_another_persons_sign_in_is_refused(database, oauth, signed):  # noqa: F811
    me = await _seed(database)
    other = httpx.URL(gcal.oauth_url(uuid.uuid4())).params["state"]
    async with _client(me) as client:
        reply = await client.post(f"/applicants/{me}/calendar/oauth/complete", json={"state": other, "code": "c"})
        assert reply.status_code == 400
        assert (await client.get(f"/applicants/{me}/calendar")).json()["connected"] is False
