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
from app.models.scraper import Job_Source, Scraper_Schedule
from app.queries.jobs import kept_options
from app.services import company_follows

NOW = datetime.datetime.now(datetime.UTC)
ANY_PLACE = SimpleNamespace(agree=lambda one, other: not one or not other or one == other)


def _row(title, hours=0, company="Acme", location="Austin, TX", number=1):
    return SimpleNamespace(
        id=uuid.UUID(int=number), company_name=company, title=title, location_raw=location,
        experience_level=None, created_at=NOW + datetime.timedelta(hours=hours),
    )


def _heard(jobs, stored, told=frozenset()):
    copies = company_follows.find_copies(jobs, stored, ANY_PLACE)
    return company_follows.unheard(jobs, copies, NOW, set(told))


def test_a_relisted_or_second_source_job_is_not_new():
    old = _row("Software Engineer", -100, company="Acme, Inc.", number=1)
    again = _row("Software Engineer (Remote)", 1, number=2)
    other = _row("Data Engineer", 1, number=3)
    elsewhere = _row("Software Engineer", 1, number=4, location="Boston, MA")
    found = _heard([again, other, elsewhere], [old, again, other, elsewhere])
    assert found == [other, elsewhere]


def test_a_copy_silences_only_if_it_predates_the_follow_or_was_told():
    first, second = _row("Software Engineer", 1, number=1), _row("Software Engineer", 2, number=2)
    assert _heard([second], [first, second]) == [second]
    assert _heard([second], [first, second], told={first.id}) == []
    assert _heard([first], [first, second], told={first.id}) == []


def test_only_one_of_several_copies_is_told_in_one_round():
    one, two = _row("Software Engineer", 1, number=1), _row("Software Engineer", 1, number=2)
    other = _row("Data Engineer", 2, number=3)
    assert company_follows.one_each([two, other, one], ANY_PLACE) == [one, other]


def test_grouping_finds_every_copy_a_pairwise_look_finds():
    titles = [
        "Software Engineer", "Software Engineer Intern", "Software Engineer Intern Summer 2027",
        "Software Engineer Intern Fall 2027", "Software Engineer New Grad", "Engineer, Software",
        "Software Engineer (Hybrid)", "Data Engineer", "", "2027",
    ]
    rows = [
        _row(title, hours, location=place, number=index + 1)
        for index, (title, place, hours) in enumerate(
            (title, place, hours) for title in titles
            for place in ("Austin, TX", "Boston, MA", None) for hours in (-5, 5)
        )
    ]
    told = {row.id for row in rows[::7]}
    copies = company_follows.find_copies(rows, rows, ANY_PLACE)
    for job in rows:
        twins = [job] + [
            other for other in rows
            if company_follows._read(job).same(company_follows._read(other), any_level=True)
            and ANY_PLACE.agree(job.location_raw, other.location_raw)
        ]
        earliest, ids = copies[job.id]
        assert earliest == min(twin.created_at for twin in twins)
        assert set().union(*ids) & told == {twin.id for twin in twins} & told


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
            id=applicant_id, full_name="Sam", **{"email": "sam@example.com", **fields}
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


async def _follow(database):
    applicant_id = await _applicant(database)
    await _add(database, Company_Follow(applicant_id=applicant_id, company_key="acme", created_at=NOW))
    return applicant_id


async def _change(database, job, **values):
    async with database() as session:
        await session.execute(update(Job_Post).where(Job_Post.id == job.id).values(**values))
        await session.commit()


async def _rounds():
    return await company_follows.notify_followers(get_engine())


@pytest.mark.anyio
async def test_a_job_that_fits_only_after_its_page_is_read_is_told_once(database, mail):
    applicant_id = await _follow(database)
    async with database() as session:
        await session.execute(
            text("INSERT INTO applicant_preferences (applicant_id, work_styles) VALUES (:id, ARRAY['remote'])"),
            {"id": applicant_id},
        )
        await session.commit()
    job = _job("Software Engineer")
    await _add(database, job)
    assert await _rounds() == 0
    await _change(database, job, work_style=dto.work_style.remote)
    assert await _rounds() == 1
    assert await _rounds() == 0


@pytest.mark.anyio
async def test_a_board_copy_of_a_replaced_list_job_is_told_once(database, mail):
    await _follow(database)
    listed = _job("Software Engineer", source="simplify")
    await _add(database, listed)
    await _add(database, _job("Software Engineer", hours=2))
    await _change(database, listed, status=dto.job_post_status.closed, closed_reason="replaced")
    assert await _rounds() == 1
    assert await _rounds() == 0
    (notice,) = await _notices(database)
    assert [row["job_id"] for row in notice.data] != [str(listed.id)]


def _undated(title, **fields):
    job = _job(title, **fields)
    job.posted_at = None
    return job


def _source(schedule, job, hours, version=None):
    return Job_Source(
        schedule_id=schedule.id, apply_url=job.apply_url, description_version=version,
        first_seen_at=NOW + datetime.timedelta(hours=hours),
    )


@pytest.mark.anyio
async def test_an_undated_job_waits_for_its_page(database, mail):
    await _follow(database)
    schedule = Scraper_Schedule(id=uuid.uuid4(), ats="rippling", token="acme", company="Acme")
    await _add(database, schedule)
    first, later, old = _undated("Cook"), _undated("Data Engineer"), _undated("Web Engineer")
    await _add(database, first, later, old)
    await _add(
        database, _source(schedule, first, -50, version=1), _source(schedule, later, 1),
        _source(schedule, old, 1),
    )
    assert await _rounds() == 0
    async with database() as session:
        await session.execute(update(Job_Source).values(description_version=1))
        await session.commit()
    await _change(database, old, posted_at=NOW - datetime.timedelta(days=5))
    assert await _rounds() == 1
    (notice,) = await _notices(database)
    assert [row["title"] for row in notice.data] == ["Data Engineer"]


@pytest.mark.anyio
async def test_an_undated_job_from_a_boards_first_read_or_from_no_board_is_silent(database, mail):
    await _follow(database)
    schedule = Scraper_Schedule(id=uuid.uuid4(), ats="bamboohr", token="acme", company="Acme")
    await _add(database, schedule)
    first, unsourced = _undated("Cook"), _undated("Data Engineer")
    await _add(database, first, unsourced)
    await _add(database, _source(schedule, first, 1, version=1))
    assert await _rounds() == 0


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
