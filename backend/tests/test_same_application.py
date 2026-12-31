import datetime as dt
import uuid
from dataclasses import replace

import pytest
from sqlalchemy import text
from workit_scraper.lists import Listed, ListRead

from app.db import get_engine
from app.scraper.lists import refresh_lists, to_listing
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

LOOP = "https://ats.rippling.com/loop/jobs/533fb89e-0bd4-46d9-aaed-63c0391a9ee2"
JR = "https://jobright.ai/jobs/info/"
SIMPLIFY = Listed(
    source="simplify", title="AI Software Engineer New Grad", company="Loop", apply_url=LOOP, student=False,
    locations=("NYC",), posted_at="2026-12-30T15:25:46+00:00", level="new_grad")
JOBRIGHT = Listed(
    source="jobright", title="2027 New Grad / AI Software Engineer (NY)", company="Loop", apply_url=JR + "aaa",
    student=False, locations=("New York, NY, United States",), posted_at="2026-12-30T00:00:00+00:00",
    company_domain="loop.com", level="new_grad")
OTHER = replace(SIMPLIFY, title="Data Analyst", apply_url="https://acme.com/jobs/1", company="Acme")


@pytest.fixture(autouse=True)
def _any_age(monkeypatch):
    monkeypatch.setattr("app.scraper.lists.window_opens", lambda: None)


async def _run(statement: str, **values):
    async with get_engine().begin() as conn:
        result = await conn.execute(text(statement), values)
        return result.all() if result.returns_rows else []


async def _store(*jobs: Listed) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(job) for job in jobs], close_missing=False)


async def _refresh(*jobs: Listed) -> dict:
    return await refresh_lists(get_engine(), read=lambda: ListRead(
        jobs=list(jobs), complete={"simplify", "jobright"}))


async def _applicant() -> uuid.UUID:
    applicant = uuid.uuid4()
    await _run("INSERT INTO auth.users (id) VALUES (:id)", id=applicant)
    await _run("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam Seeker')",
               id=applicant, email=f"{applicant}@example.com")
    return applicant


async def _track(applicant: uuid.UUID, url: str, stage: str = "applied", notes: str | None = None) -> None:
    await _run("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at, notes)"
               " SELECT :a, id, CAST(:stage AS application_stage), CAST(:at AS timestamptz), :notes FROM job_postings WHERE apply_url = :url",
               a=applicant, url=url, stage=stage, notes=notes,
               at=dt.datetime(2026, 12, 30, tzinfo=dt.UTC) if stage in ("applied", "interviewing") else None)


async def _tracked(applicant: uuid.UUID) -> list[tuple[str, str]]:
    return [tuple(row) for row in await _run(
        "SELECT p.apply_url, a.stage::text FROM job_applications a JOIN job_postings p ON p.id = a.job_id"
        " WHERE a.applicant_id = :a ORDER BY p.apply_url", a=applicant)]


async def _open() -> list[str]:
    return sorted(row[0] for row in await _run("SELECT apply_url FROM job_postings WHERE status = 'published'"))


async def test_two_applications_to_copies_of_one_job_become_one(database) -> None:
    await _store(JOBRIGHT, SIMPLIFY)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT.apply_url, "interviewing", notes="Met Ana")
    await _track(applicant, LOOP, notes="Sent on the site")
    for _ in range(2):
        await _refresh(JOBRIGHT, SIMPLIFY)
        assert await _tracked(applicant) == [(LOOP, "interviewing")]
        assert await _open() == [LOOP]
    [(notes, applied)] = await _run("SELECT notes, applied_at FROM job_applications")
    assert set(notes.split("\n\n")) == {"Met Ana", "Sent on the site"}
    assert applied is not None


async def test_everyone_on_either_copy_ends_on_the_employers(database) -> None:
    await _store(JOBRIGHT, SIMPLIFY)
    one, two = await _applicant(), await _applicant()
    await _track(one, JOBRIGHT.apply_url)
    await _track(two, LOOP, "saved")
    await _refresh(JOBRIGHT, SIMPLIFY)
    assert await _tracked(one) == [(LOOP, "applied")]
    assert await _tracked(two) == [(LOOP, "saved")]
    assert await _open() == [LOOP]


async def test_copies_no_list_names_any_more_are_joined(database) -> None:
    await _store(JOBRIGHT, SIMPLIFY)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT.apply_url)
    await _track(applicant, LOOP)
    await _run("UPDATE job_postings SET status = 'closed', closes_at = now(), closed_reason = 'gone_from_board'")
    await _refresh(OTHER)
    assert await _tracked(applicant) == [(LOOP, "applied")]


async def test_what_hangs_on_the_application_moves_with_it(database) -> None:
    await _store(JOBRIGHT, SIMPLIFY)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT.apply_url)
    await _track(applicant, LOOP)
    mine = {"a": applicant, "url": JOBRIGHT.apply_url}
    await _run("INSERT INTO application_events (applicant_id, job_id, kind, status, source, title, on_day)"
               " SELECT :a, id, (enum_range(NULL::application_event_kind))[1],"
               " (enum_range(NULL::application_event_status))[1], (enum_range(NULL::application_event_source))[1],"
               " 'Interview', '2027-01-05' FROM job_postings WHERE apply_url = :url", **mine)
    await _run("INSERT INTO sent_applications (applicant_id, job_id, answers)"
               " SELECT :a, id, '[[1, \"Sam\"]]' FROM job_postings WHERE apply_url = :url", **mine)
    await _run("INSERT INTO sent_applications (applicant_id, job_id, answers, draft)"
               " SELECT :a, id, '[]', true FROM job_postings WHERE apply_url = :url", a=applicant, url=LOOP)
    for url, names in ((JOBRIGHT.apply_url, ("why", "how")), (LOOP, ("why",))):
        for name in names:
            await _run("INSERT INTO written_answers (applicant_id, job_id, name, label, required, position, answer)"
                       " SELECT :a, id, :name, :name, true, 1, :url FROM job_postings WHERE apply_url = :url",
                       a=applicant, url=url, name=name)
    await _run("INSERT INTO cover_letters (id, applicant_id, name, source, job_id)"
               " SELECT gen_random_uuid(), :a, 'Loop', 'own', id FROM job_postings WHERE apply_url = :url", **mine)
    await _refresh(JOBRIGHT, SIMPLIFY)
    [(job,)] = await _run("SELECT id FROM job_postings WHERE apply_url = :url", url=LOOP)
    assert await _run("SELECT job_id FROM application_events") == [(job,)]
    assert await _run("SELECT job_id FROM cover_letters") == [(job,)]
    assert await _run("SELECT job_id, answers::text, draft FROM sent_applications") == [(job, '[[1, "Sam"]]', False)]
    assert await _run("SELECT name, answer FROM written_answers ORDER BY name") == [
        ("how", JOBRIGHT.apply_url), ("why", LOOP)]


async def test_two_tailored_resumes_are_both_kept(database) -> None:
    await _store(JOBRIGHT, SIMPLIFY)
    applicant = await _applicant()
    for url in (JOBRIGHT.apply_url, LOOP):
        await _track(applicant, url)
        await _run("INSERT INTO built_resumes (applicant_id, name, template, job_posting_id)"
                   " SELECT :a, 'Loop', 'jakes', id FROM job_postings WHERE apply_url = :url", a=applicant, url=url)
    await _refresh(JOBRIGHT, SIMPLIFY)
    assert await _tracked(applicant) == [(LOOP, "applied")]
    assert await _run("SELECT count(*) FROM built_resumes") == [(2,)]
    assert await _open() == [LOOP]


async def test_an_application_being_filled_is_left_until_it_is_done(database) -> None:
    await _store(JOBRIGHT, SIMPLIFY)
    filling, sent = await _applicant(), await _applicant()
    for applicant in (filling, sent):
        await _track(applicant, JOBRIGHT.apply_url, "queued")
    await _track(filling, LOOP, "saved")
    await _track(sent, LOOP)
    await _refresh(JOBRIGHT, SIMPLIFY)
    assert await _tracked(filling) == [(LOOP, "saved"), (JOBRIGHT.apply_url, "queued")]
    assert await _tracked(sent) == [(LOOP, "applied")]


@pytest.mark.parametrize("change", [
    {"title": "2027 New Grad / AI Software Engineer (Identity & Risk)"},
    {"locations": ("Chicago, IL, United States",)},
    {"locations": ()},
    {"posted_at": "2025-12-30T00:00:00+00:00"},
])
async def test_jobs_that_may_differ_keep_both_applications(database, change) -> None:
    other = replace(JOBRIGHT, **change)
    await _store(other, SIMPLIFY)
    applicant = await _applicant()
    await _track(applicant, other.apply_url)
    await _track(applicant, LOOP)
    await _refresh(other, SIMPLIFY)
    assert len(await _tracked(applicant)) == 2


async def test_two_openings_that_fit_keep_both_applications(database) -> None:
    second = replace(SIMPLIFY, apply_url=LOOP[:-4] + "0000")
    await _store(JOBRIGHT, SIMPLIFY, second)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT.apply_url)
    await _track(applicant, LOOP)
    await _refresh(JOBRIGHT, SIMPLIFY, second)
    assert len(await _tracked(applicant)) == 2


async def test_jobrights_own_copies_become_one_application(database) -> None:
    copies = [replace(JOBRIGHT, apply_url=JR + name) for name in ("aaa", "bbb", "ccc")]
    await _store(*copies)
    applicant = await _applicant()
    for copy in copies:
        await _track(applicant, copy.apply_url)
    await _refresh(*copies)
    assert await _tracked(applicant) == [(copies[0].apply_url, "applied")]
    assert await _open() == [copies[0].apply_url]
