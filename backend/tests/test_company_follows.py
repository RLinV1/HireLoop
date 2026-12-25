import datetime
import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import pytest
from sqlalchemy import select, text, update

from app.db import get_engine
from app.main import app
from app.models import dto
from app.models.company_follows import Company_Follow
from app.models.jobs import Job_Post
from app.models.notification import Notification
from app.models.profiles import Applicant_Profile
from app.queries.jobs import kept_options
from app.services import company_follows

NOW = datetime.datetime.now(datetime.UTC)
ANY_PLACE = SimpleNamespace(agree=lambda one, other: not one or not other or one == other)


def _row(title, hours=0, company="Acme", location="Austin, TX", number=1):
    return SimpleNamespace(
        id=uuid.UUID(int=number), company_name=company, title=title, location_raw=location,
        experience_level=None, created_at=NOW + datetime.timedelta(hours=hours),
    )


def test_a_relisted_or_second_source_job_is_not_new():
    old = _row("Software Engineer", -100, company="Acme, Inc.", number=1)
    again = _row("Software Engineer (Remote)", number=2)
    other = _row("Data Engineer", number=3)
    elsewhere = _row("Software Engineer", number=4, location="Boston, MA")
    found = company_follows.originals([again, other, elsewhere], [old, again, other, elsewhere], ANY_PLACE)
    assert found == [other, elsewhere]


def test_two_copies_in_one_run_count_once():
    one, two = _row("Software Engineer", number=1), _row("Software Engineer", number=2)
    assert company_follows.originals([two, one], [two, one], ANY_PLACE) == [one]


def _job(title, company="Acme", hours=1, posted_hours=1, **fields):
    at = NOW + datetime.timedelta(hours=hours)
    return Job_Post(
        id=uuid.uuid4(), company_name=company, title=title, location_raw="Austin, TX",
        apply_url=f"https://jobs.example.com/{uuid.uuid4()}", created_at=at,
        posted_at=NOW + datetime.timedelta(hours=posted_hours), **fields,
    )


async def _applicant(database, **fields):
    applicant_id = uuid.uuid4()
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        session.add(Applicant_Profile(
            id=applicant_id, email="sam@example.com", full_name="Sam", **fields
        ))
        await session.commit()
    return applicant_id


async def _add(database, *rows):
    async with database() as session:
        session.add_all(rows)
        await session.commit()


async def _notices(database):
    async with database() as session:
        return (await session.scalars(select(Notification).order_by(Notification.created_at))).all()


@pytest.fixture
def mail(monkeypatch):
    sent = AsyncMock(return_value=True)
    monkeypatch.setattr(company_follows, "send_email", sent)
    kept_options.forget()
    yield sent
    kept_options.forget()


@pytest.mark.anyio
async def test_one_notice_for_several_new_jobs_and_never_twice(database, mail):
    applicant_id = await _applicant(database, job_alerts_enabled=True)
    await _add(database, _job("Already Open", hours=-1, posted_hours=-1))
    await _add(database, Company_Follow(applicant_id=applicant_id, company_key="acme", created_at=NOW))
    await _add(
        database,
        _job("Software Engineer"),
        _job("Data Engineer"),
        _job("Already Open"),
        _job("Old Posting", posted_hours=-100),
        _job("Elsewhere", company="Other"),
    )

    assert await company_follows.notify_followers(get_engine()) == 1
    assert await company_follows.notify_followers(get_engine()) == 0

    (notice,) = await _notices(database)
    assert notice.type == "company_follow"
    assert notice.title == "2 New Jobs at Acme"
    assert {job["title"] for job in notice.data} == {"Software Engineer", "Data Engineer"}
    assert {job["company_key"] for job in notice.data} == {"acme"}
    assert mail.await_count == 1


@pytest.mark.anyio
async def test_the_job_preferences_and_the_email_switch_apply(database, mail):
    applicant_id = await _applicant(database)
    async with database() as session:
        await session.execute(
            text("INSERT INTO applicant_preferences (applicant_id, job_types) VALUES (:id, ARRAY['internship'])"),
            {"id": applicant_id},
        )
        await session.commit()
    await _add(database, Company_Follow(applicant_id=applicant_id, company_key="acme", created_at=NOW))
    await _add(database, _job("Software Engineer", job_type=dto.job_type.full_time))
    assert await company_follows.notify_followers(get_engine()) == 0
    await _add(database, _job("Data Intern", job_type=dto.job_type.internship))
    assert await company_follows.notify_followers(get_engine()) == 1
    (notice,) = await _notices(database)
    assert notice.title == "New Job at Acme"
    assert mail.await_count == 0


@pytest.mark.anyio
async def test_follow_unfollow_and_the_followed_filter(database, mail, monkeypatch):
    from app import deps
    from app.schemas.auth import AccountType, AuthenticatedAccount

    applicant_id = await _applicant(database)
    await _add(database, _job("Software Engineer"), _job("Cook", company="Other"))
    account = AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )
    app.dependency_overrides[deps.get_current_account] = lambda: account
    app.dependency_overrides[deps.get_signed_in_applicant_id] = lambda: applicant_id
    base = f"/applicants/{applicant_id}/followed-companies"
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
            assert (await client.put(f"{base}/nobody")).status_code == 404
            assert (await client.put(f"{base}/acme")).status_code == 204
            async with database() as session:
                await session.execute(update(Company_Follow).values(created_at=NOW - datetime.timedelta(days=1)))
                await session.commit()
            assert (await client.put(f"{base}/acme")).status_code == 204
            assert (await client.get(base)).json() == {"keys": ["acme"]}
            async with database() as session:
                assert await session.scalar(select(Company_Follow.created_at)) < NOW
            followed = (await client.get("/companies", params={"followed": "true"})).json()
            assert [c["key"] for c in followed["companies"]] == ["acme"]
            assert (await client.get(f"/applicants/{uuid.uuid4()}/followed-companies")).status_code == 403
            assert (await client.delete(f"{base}/acme")).status_code == 204
            assert (await client.get(base)).json() == {"keys": []}
            app.dependency_overrides[deps.get_signed_in_applicant_id] = lambda: None
            assert (await client.get("/companies", params={"followed": "true"})).status_code == 401
    finally:
        app.dependency_overrides.clear()
