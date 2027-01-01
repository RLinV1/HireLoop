"""
The scraper's health for admins (KAN-879): GET /admin/scrape-health counts
boards (failing, resting, stale), board reads per day per hiring system with
their mean time and new jobs, and lists failing boards with their last error.
"""

import datetime
import uuid

import httpx
import pytest
from sqlalchemy import text

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.models import dto
from app.models.jobs import Job_Post
from app.queries import scrape_health
from app.schemas.auth import AccountType, AuthenticatedAccount

pytestmark = pytest.mark.anyio

ADMIN = "dev@example.com"


def _as(email: str) -> None:
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=uuid.uuid4(), email=email, full_name="Test", account_type=AccountType.APPLICANT, onboarding_completed=True,
    )


async def _board(session, ats, token, *, last_read, failures=0, rest_until=None, enabled=True) -> uuid.UUID:
    return (await session.execute(text(
        "INSERT INTO scraper_schedules (ats, token, company, enabled, last_read_at, consecutive_failures, rest_until)"
        " VALUES (:ats, :token, :token, :enabled, :last_read, :failures, :rest) RETURNING id"
    ), {"ats": ats, "token": token, "enabled": enabled, "last_read": last_read, "failures": failures,
        "rest": rest_until})).scalar_one()


async def _task(session, schedule_id, status, *, at, seconds=10, error=None) -> None:
    await session.execute(text(
        "INSERT INTO scraper_tasks (schedule_id, status, started_at, finished_at, error)"
        " VALUES (:s, :status, :start, :at, :error)"
    ), {"s": schedule_id, "status": status, "start": at - datetime.timedelta(seconds=seconds), "at": at,
        "error": error})


async def test_scrape_health_counts_boards_reads_and_failures_for_admins_only(database, monkeypatch, now):
    monkeypatch.setattr(get_settings(), "hireloop_admins", ADMIN)
    scrape_health.forget()
    async with database() as s:
        good = await _board(s, "greenhouse", "acme", last_read=now)
        bad = await _board(s, "greenhouse", "broken", last_read=now, failures=3,
                           rest_until=now + datetime.timedelta(hours=1))
        await _board(s, "lever", "old", last_read=now - datetime.timedelta(days=3))
        await _board(s, "lever", "off", last_read=now, enabled=False, failures=9)  # disabled: counted nowhere
        await _task(s, good, "done", at=now, seconds=10)
        await _task(s, good, "done", at=now, seconds=20)
        await _task(s, bad, "failed", error="HTTP 404", at=now.replace(hour=0, minute=0, second=0))
        await _task(s, bad, "failed", at=now, error="HTTP 500")
        await _task(s, good, "done", at=now - datetime.timedelta(days=30))  # outside the window
        # the backlog: one active task a board (scraper_tasks_active_schedule_idx)
        await s.execute(text("INSERT INTO scraper_tasks (schedule_id) VALUES (:g), (:b)"), {"g": good, "b": bad})
        await s.execute(text("INSERT INTO job_sources (schedule_id, apply_url) VALUES (:s, 'https://a/1'), (:s, 'https://a/2')"),
                        {"s": good})
        await s.commit()

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as api:
            _as("sam@example.com")
            assert (await api.get("/admin/scrape-health")).status_code == 403
            _as(ADMIN)
            answer = (await api.get("/admin/scrape-health?days=7")).json()
            # Kept for 10 minutes: a board added now is not in the next answer.
            async with database() as s:
                await _board(s, "ashby", "late", last_read=now)
                await s.commit()
            assert (await api.get("/admin/scrape-health?days=7")).json() == answer
    finally:
        app.dependency_overrides.pop(get_current_account, None)

    assert answer["last_import_at"] is None and answer["read_at"]
    boards = answer["boards"]
    assert boards.pop("oldest_pending_at") is not None
    assert boards == {"boards": 3, "failing": 1, "resting": 1, "stale": 1, "pending": 2, "claimed": 0}
    assert [(r["ats"], r["boards"], r["read"]) for r in answer["systems"]] == [("greenhouse", 2, 2), ("lever", 1, 1)]
    today = {r["ats"]: r for r in answer["days"] if r["day"] == now.date().isoformat()}
    assert today["greenhouse"]["done"] == 2
    assert today["greenhouse"]["failed"] == 2
    assert today["greenhouse"]["mean_seconds"] == pytest.approx(15)
    assert today["greenhouse"]["new_jobs"] == 2
    assert sum(r["done"] for r in answer["days"]) == 2
    assert [(b["token"], b["consecutive_failures"], b["last_error"]) for b in answer["failing"]] == [
        ("broken", 3, "HTTP 500")
    ]


async def test_scrape_health_says_why_the_other_boards_are_not_read(database, monkeypatch, now):
    monkeypatch.setattr(get_settings(), "hireloop_admins", ADMIN)
    scrape_health.forget()
    hour = datetime.timedelta(hours=1)
    async with database() as s:
        async def board(token, *answers, read=False):
            schedule = await _board(s, "workday", token, last_read=now if read else None)
            for ago, (status, error) in enumerate(reversed(answers)):
                await _task(s, schedule, status, error=error, at=now - ago * hour)

        await board("good", ("failed", "robots.txt"), ("done", None), read=True)
        await board("down-now", ("done", None), ("failed", "timeout: slow"), read=True)
        await board("gone", ("done", "no such board"), ("done", "no such board"), read=True)
        await board("forbidden-since", ("done", None), ("failed", "robots.txt"), read=True)
        await board("forbidden", ("failed", "unreachable: x"), ("failed", "robots.txt"))
        await board("large", ("failed", "too large: 17,815 postings"))
        await board("waiting")
        await s.commit()

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as api:
            _as(ADMIN)
            answer = (await api.get("/admin/scrape-health")).json()
    finally:
        app.dependency_overrides.pop(get_current_account, None)

    [workday] = answer["systems"]
    assert (workday["boards"], workday["read"]) == (7, 2)
    assert workday["unread"] == [
        {"reason": "robots.txt", "boards": 2},
        {"reason": None, "boards": 1},
        {"reason": "no such board", "boards": 1},
        {"reason": "too large", "boards": 1},
    ]


async def test_scrape_health_groups_failed_reads_by_reason(database, monkeypatch, now):
    monkeypatch.setattr(get_settings(), "hireloop_admins", ADMIN)
    scrape_health.forget()
    minute = datetime.timedelta(minutes=1)
    async with database() as s:
        acme = await _board(s, "ashby", "acme", last_read=now)
        globex = await _board(s, "workday", "globex", last_read=now)
        # One cause, two boards, three reads: the text after the reason differs per board.
        await _task(s, acme, "failed", error="publish failed: boom on acme", at=now - 5 * minute)
        await _task(s, acme, "failed", error="publish failed: boom on acme", at=now - 4 * minute)
        await _task(s, globex, "failed", error="publish failed: boom on globex", at=now - 3 * minute)
        await _task(s, globex, "failed", error="robots.txt", at=now - minute)
        await _task(s, globex, "failed", error="timeout: old", at=now - datetime.timedelta(days=30))  # outside
        await _task(s, acme, "done", at=now)  # a good read is in no group
        await s.commit()

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as api:
            _as(ADMIN)
            answer = (await api.get("/admin/scrape-health?days=7")).json()
    finally:
        app.dependency_overrides.pop(get_current_account, None)

    assert [(e["reason"], e["boards"], e["reads"], e["token"], e["error"]) for e in answer["errors"]] == [
        ("publish failed", 2, 3, "globex", "publish failed: boom on globex"),
        ("robots.txt", 1, 1, "globex", "robots.txt"),
    ]
    assert datetime.datetime.fromisoformat(answer["errors"][0]["last_at"]) == now - 3 * minute


async def test_scrape_health_counts_open_jobs_only_the_public_lists_gave(database, monkeypatch):
    monkeypatch.setattr(get_settings(), "hireloop_admins", ADMIN)
    scrape_health.forget()
    async with database() as s:
        for url, source, status in (
            ("https://a/1", "simplify", "published"),
            ("https://a/2", "simplify", "published"),
            ("https://a/3", "simplify", "closed"),
            ("https://a/4", None, "published"),
        ):
            s.add(Job_Post(title="Software Intern", company_name="Acme", apply_url=url, source=source,
                           status=dto.job_post_status[status]))
        await s.commit()

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as api:
            _as(ADMIN)
            answer = (await api.get("/admin/scrape-health")).json()
    finally:
        app.dependency_overrides.pop(get_current_account, None)

    assert answer["lists"] == [
        {"source": "simplify", "jobs": 2}, {"source": "speedyapply", "jobs": 0},
        {"source": "coawp", "jobs": 0}, {"source": "careerkernel", "jobs": 0}, {"source": "jobright", "jobs": 0},
    ]


async def test_scrape_health_reports_boards_the_hourly_round_could_not_read(database, monkeypatch, now):
    monkeypatch.setattr(get_settings(), "hireloop_admins", ADMIN)
    scrape_health.forget()
    minute = datetime.timedelta(minutes=1)
    async with database() as s:
        async def board(ats, token, *answers, enabled=True):
            schedule = await _board(s, ats, token, last_read=now, failures=1, enabled=enabled)
            for ago, (status, error) in enumerate(reversed(answers)):
                await _task(s, schedule, status, error=error, at=now - ago * minute)

        refused = ("failed", "hourly round: refused")
        await board("workday", "w1", ("done", None), refused)
        await board("workday", "w2", ("failed", "HTTP 500"), refused)
        await board("oracle", "o", ("failed", "hourly round: timeout: slow"))
        await board("oracle", "late", ("failed", "hourly round: out of time"))
        await board("workday", "since-read", refused, ("done", None))
        await board("workday", "off", refused, enabled=False)
        stale = await _board(s, "workday", "stale", last_read=now)
        await _task(s, stale, "failed", error=refused[1], at=now - datetime.timedelta(hours=25))
        await s.commit()

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as api:
            _as(ADMIN)
            answer = (await api.get("/admin/scrape-health")).json()
    finally:
        app.dependency_overrides.pop(get_current_account, None)

    assert answer["hourly_unread"] == [
        {"ats": "workday", "reason": "refused", "boards": 2},
        {"ats": "oracle", "reason": "out of time", "boards": 1},
        {"ats": "oracle", "reason": "timeout", "boards": 1},
    ]
    assert [(e["reason"], e["reads"]) for e in answer["errors"]] == [("HTTP 500", 1)]
    assert sum(r["failed"] for r in answer["days"]) == 1
    assert {b["token"]: b["last_error"] for b in answer["failing"]} == {
        "w1": None, "w2": "HTTP 500", "o": None, "late": None, "since-read": None, "stale": None,
    }
    unread = {system["ats"]: system["unread"] for system in answer["systems"]}
    assert unread == {"workday": [], "oracle": []}
