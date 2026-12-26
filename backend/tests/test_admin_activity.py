import asyncio
import datetime
import uuid

import pytest
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import text

from app import deps
from app.models.fill_events import Fill_Event
from app.schemas.auth import AccountType, AuthenticatedAccount
from tests.test_admin_accounts import _call, people  # noqa: F401

pytestmark = pytest.mark.anyio

BEARER = HTTPAuthorizationCredentials(scheme="Bearer", credentials="token")


def _signed_in(monkeypatch, account_id):
    async def decode(_token):
        return {"sub": str(account_id), "app_metadata": {"account_type": "applicant"}}

    monkeypatch.setattr(deps, "decode_access_token", decode)


def _account(monkeypatch, last_seen_at):
    account = AuthenticatedAccount(
        id=uuid.uuid4(), email="sam@example.com", full_name="Sam", account_type=AccountType.APPLICANT,
        onboarding_completed=True, last_seen_at=last_seen_at,
    )

    async def load(*_args):
        return account

    _signed_in(monkeypatch, account.id)
    monkeypatch.setattr(deps, "load_account", load)
    return account


async def _settle():
    await asyncio.gather(*deps._seeing.values())


async def test_a_failed_last_seen_write_does_not_break_the_request(monkeypatch, caplog):
    account = _account(monkeypatch, None)

    def broken():
        raise OSError("database is down")

    monkeypatch.setattr(deps, "get_sessionmaker", broken)
    assert await deps.get_current_account(BEARER, db=None) == account
    await _settle()
    assert "last seen" in caplog.text


@pytest.mark.parametrize(("ago", "writes"), [(None, 1), (datetime.timedelta(seconds=20), 0), (datetime.timedelta(minutes=2), 1)])
async def test_only_a_stale_last_seen_is_written_and_only_once_at_a_time(monkeypatch, ago, writes):
    _account(monkeypatch, ago and datetime.datetime.now(datetime.UTC) - ago)
    written = []

    async def mark(account_id):
        written.append(account_id)

    monkeypatch.setattr(deps, "_mark_seen", mark)
    for _ in range(3):
        await deps.get_current_account(BEARER, db=None)
    await _settle()
    assert len(written) == writes


def test_last_seen_stays_out_of_the_account_the_api_answers_with():
    account = AuthenticatedAccount(
        id=uuid.uuid4(), email="sam@example.com", full_name="Sam", account_type=AccountType.APPLICANT,
        onboarding_completed=True, last_seen_at=datetime.datetime.now(datetime.UTC),
    )
    assert "last_seen_at" not in account.model_dump()


async def _row(database, account_id):
    async with database() as s:
        found = await s.execute(
            text("SELECT last_seen_at, updated_at FROM applicant_profiles WHERE id = :id"), {"id": account_id}
        )
        return found.one()


async def _seen(database, account_id, ago):
    async with database() as s:
        await s.execute(
            text("UPDATE applicant_profiles SET last_seen_at = now() - CAST(:ago AS interval) WHERE id = :id"),
            {"ago": ago, "id": account_id},
        )
        await s.commit()


async def _me():
    assert (await _call("GET", "/auth/me", headers={"Authorization": "Bearer token"})).status_code == 200
    await _settle()


async def test_a_request_writes_last_seen_at_most_once_a_minute(database, people, monkeypatch):  # noqa: F811
    sam = people.ids["sam"]
    _signed_in(monkeypatch, sam)
    before = await _row(database, sam)
    assert before.last_seen_at is None

    await _me()
    first = await _row(database, sam)
    assert first.last_seen_at is not None
    assert first.updated_at == before.updated_at

    await _me()
    await deps._mark_seen(sam)
    assert (await _row(database, sam)).last_seen_at == first.last_seen_at

    await _seen(database, sam, datetime.timedelta(minutes=2))
    stale = await _row(database, sam)
    await _me()
    assert (await _row(database, sam)).last_seen_at > stale.last_seen_at


async def test_the_activity_totals(database, people):  # noqa: F811
    for name, ago in (("owner", 0), ("maya", 4), ("ivan", 60), ("sam", 2 * 24 * 60)):
        await _seen(database, people.ids[name], datetime.timedelta(minutes=ago))
    now = datetime.datetime.now(datetime.UTC)
    async with database() as s:
        await s.execute(
            text("UPDATE applicant_profiles SET created_at = now() - interval '8 days' WHERE id = :id"),
            {"id": people.ids["leo"]},
        )
        for days, final_step in ((0, None), (0, False), (0, True), (31, None)):
            s.add(Fill_Event(
                created_at=now - datetime.timedelta(days=days), job_system="workday", engine_version="1",
                extension_version="1", mode="single", fields=1, filled=1, guessed=0, needs_you=0, failed=0,
                errors={}, duration_ms=1, final_step=final_step,
            ))
        jobs = (
            ("sam", "applied", 0), ("sam", "interviewing", 2), ("sam", "rejected", 40), ("sam", "offer", None),
            ("sam", "saved", None), ("sam", "queued", None), ("leo", "needs_you", None), ("leo", "in_progress", None),
        )
        for name, stage, days in jobs:
            job = uuid.uuid4()
            await s.execute(
                text(
                    "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                    " VALUES (:j, 'Role', 'published', 'Acme', :url, 'student')"
                ),
                {"j": job, "url": f"https://example.com/{job}"},
            )
            await s.execute(
                text("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at) VALUES (:a, :j, :s, :at)"),
                {
                    "a": people.ids[name], "j": job, "s": stage,
                    "at": None if days is None else now - datetime.timedelta(days=days),
                },
            )
        await s.commit()

    people.as_("maya")
    assert (await _call("GET", "/admin/activity")).json() == {
        "online": 2, "active_today": 3, "new_users": 4, "forms_filled": 2, "applications_sent": 2,
        "in_progress": 3,
    }


async def test_only_admins_read_the_activity(people):  # noqa: F811
    people.as_("sam")
    assert (await _call("GET", "/admin/activity")).status_code == 403
