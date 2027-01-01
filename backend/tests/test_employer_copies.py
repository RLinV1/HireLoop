import uuid
from types import SimpleNamespace

import pytest
from sqlalchemy import text
from workit_scraper.lists import Listed

from app.db import get_engine
from app.models import dto
from app.scraper.lists import _misnamed, _name, link_employers, to_listing
from app.scraper.same_job import BoardPostings, Places, Posting
from app.scraper.worker import _build_resolvers
from app.scripts.import_jobs import import_feed
from app.services.location_resolver import LocationResolver

ASHBY = "https://jobs.ashbyhq.com/meow/"
GRADUATES = f"{ASHBY}277055dc-d55f-4afd-93df-ac2b659fcec8/application"
PLAIN = f"{ASHBY}d877b189-6f43-4e4e-ac89-54936b57dac8/application"
FULL_TITLE = "Software Engineer - December 2026 Graduates"
JOBRIGHT = "https://jobright.ai/jobs/info/6b326e312b2cc6cccfe78a6d"
SIMPLIFY = f"{GRADUATES}?embed=true"
SPEEDYAPPLY = PLAIN.removesuffix("/application")
SEEN = {"meow": BoardPostings([
    Posting(PLAIN, "Software Engineer ", "New York City", "2026-12-28T14:08:36+00:00"),
    Posting(GRADUATES, FULL_TITLE, "New York City", "2026-12-28T14:08:42+00:00"),
], False)}


def _listed(source: str, url: str, title: str, place: str = "NYC", **facts) -> Listed:
    return Listed(source=source, title=title, company="Meow", apply_url=url, locations=(place,),
                  posted_at="2026-12-28T00:00:00+00:00", **({"student": False, "level": "new_grad"} | facts))


COPIES = (
    _listed("simplify", SIMPLIFY, "Software Engineer"),
    _listed("speedyapply", SPEEDYAPPLY, "Software Engineer", "New York City, NY"),
    _listed("jobright", JOBRIGHT, FULL_TITLE, "New York, NY, United States"),
)


def test_a_posting_has_one_name_behind_its_link_shapes() -> None:
    assert _name(SIMPLIFY) == _name(GRADUATES) != _name(PLAIN) == _name(SPEEDYAPPLY)
    assert _name("https://acme.com/careers") == "https://acme.com/careers"


@pytest.mark.parametrize(("title", "student", "on_board", "misnamed"), [
    ("Software Engineer", False, FULL_TITLE, True),
    ("Software Engineer, New Grad", False, "Software Engineer ", False),
    ("Software Engineer Intern", True, "Software Engineer - Internal Tools", False),
    ("Software Engineer Intern", True, "Data Engineer Intern", True),
    ("Software Engineer", False, "Software Engineer, New Grad 2027", True),
    ("Software Engineer", False, "Software Engineer, New Grad", True),
    ("Software Engineer, New Grad", False, "Software Engineer, New Grad 2027", True),
    ("Software Engineer Intern", True, "Software Engineer Intern - Summer 2027", True),
    ("Software Engineer Intern - Summer 2027", True, "Software Engineer Intern - Summer 2027 (12 weeks)", True),
    ("Software Engineer Intern - Summer 2026", True, "Software Engineer Intern - Summer 2027", True),
    ("Software Engineer Intern - Summer 2027", True, "Software Engineer Intern", False),
    ("Software Engineer, New Grad 2027", False, "Software Engineer, Payments", False),
    ("Software Engineer, Payments", False, "Software Engineer", False),
    ("Software Engineer II", False, "Software Engineer 2", False),
])
def test_when_a_list_title_names_the_job_differently(title, student, on_board, misnamed) -> None:
    places = Places(LocationResolver({"US"}, {"US-NY": "New York"}))
    row = SimpleNamespace(title=title, location_raw="NYC",
                          experience_level=dto.experience_level.student if student else None)
    assert _misnamed(row, Posting(PLAIN, on_board, "New York City", None), places, False) is misnamed


@pytest.mark.parametrize(("title", "on_board", "shared", "misnamed"), [
    ("PhD Localization Research Intern", "PhD R&D Intern", True, False),
    ("PhD Localization Research Intern", "PhD R&D Intern", False, True),
    ("Civil Engineering Intern", "Civil Engineering Intern - Summer 2027", True, True),
    ("Software Engineer Intern", "Embedded Software Engineer Intern", True, True),
])
def test_a_title_several_postings_share_never_drops_what_tells_a_job_apart(title, on_board, shared, misnamed) -> None:
    places = Places(LocationResolver({"US"}, {"US-NY": "New York"}))
    row = SimpleNamespace(title=title, location_raw="NYC", experience_level=dto.experience_level.student)
    assert _misnamed(row, Posting(PLAIN, on_board, "New York City", None), places, shared) is misnamed


async def _run(statement: str, **values) -> list[tuple]:
    async with get_engine().begin() as conn:
        result = await conn.execute(text(statement), values)
        return [tuple(row) for row in result.all()] if result.returns_rows else []


async def _store(*jobs: Listed) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(job) for job in jobs], close_missing=False)


async def _applicant() -> uuid.UUID:
    applicant = uuid.uuid4()
    await _run("INSERT INTO auth.users (id) VALUES (:id)", id=applicant)
    await _run("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam Seeker')",
               id=applicant, email=f"{applicant}@example.com")
    return applicant


async def _track(applicant: uuid.UUID, url: str, stage: str, hours_ago: int = 5) -> None:
    await _run("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at, created_at)"
               " SELECT :a, id, CAST(CAST(:stage AS text) AS application_stage),"
               " CASE WHEN CAST(:stage AS text) = 'applied' THEN now() END,"
               " now() - make_interval(hours => :ago) FROM job_postings WHERE apply_url = :url",
               a=applicant, url=url, stage=stage, ago=hours_ago)


async def _link(seen=None) -> int:
    async with get_engine().begin() as conn:
        resolver, _ = await _build_resolvers(conn)
        return await link_employers(conn, SEEN if seen is None else seen, resolver)


async def _tracked(applicant: uuid.UUID) -> list[tuple]:
    return await _run("SELECT p.apply_url, p.title, a.stage::text FROM job_applications a"
                      " JOIN job_postings p ON p.id = a.job_id WHERE a.applicant_id = :a ORDER BY p.apply_url",
                      a=applicant)


async def _open() -> list[tuple]:
    return await _run("SELECT apply_url, title, source FROM job_postings WHERE status = 'published' ORDER BY apply_url")


@pytest.mark.anyio
async def test_a_submit_on_simplifys_copy_reaches_jobrights_card(database) -> None:
    await _store(*COPIES)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT, "in_progress")
    await _track(applicant, SIMPLIFY, "applied")
    for _ in range(2):
        await _link()
        assert await _tracked(applicant) == [(GRADUATES, FULL_TITLE, "applied")]
        assert await _open() == [(GRADUATES, FULL_TITLE, None), (SPEEDYAPPLY, "Software Engineer", "speedyapply")]


@pytest.mark.anyio
async def test_the_other_job_at_the_company_is_never_marked(database) -> None:
    await _store(*COPIES)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT, "in_progress")
    await _track(applicant, SPEEDYAPPLY, "applied")
    await _link()
    assert sorted(await _tracked(applicant)) == [
        (GRADUATES, FULL_TITLE, "in_progress"), (SPEEDYAPPLY, "Software Engineer", "applied")]


@pytest.mark.anyio
async def test_a_copy_holding_the_postings_link_hands_it_over(database) -> None:
    await _store(_listed("simplify", SIMPLIFY, FULL_TITLE), _listed("speedyapply", GRADUATES, FULL_TITLE + " 2"))
    applicant = await _applicant()
    await _track(applicant, SIMPLIFY, "applied")
    assert await _link() == 1
    assert await _tracked(applicant) == [(GRADUATES, FULL_TITLE, "applied")]
    assert await _open() == [(GRADUATES, FULL_TITLE, None)]


@pytest.mark.anyio
async def test_every_copy_joins_the_boards_own_job(database) -> None:
    await _store(*COPIES)
    async with get_engine().begin() as conn:
        board = to_listing(_listed("simplify", GRADUATES, FULL_TITLE)).model_copy(update={"source": None})
        await import_feed(conn, [board], close_missing=False)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT, "in_progress")
    await _track(applicant, SIMPLIFY, "applied")
    await _link()
    assert await _tracked(applicant) == [(GRADUATES, FULL_TITLE, "applied")]


@pytest.mark.anyio
async def test_a_job_the_person_added_from_the_form_joins_too(database) -> None:
    await _store(COPIES[2])
    await _run("INSERT INTO job_postings (apply_url, company_name, title, status, added_by_student)"
               " VALUES (:url, 'Meow', 'Software Engineer', 'published', true)", url=GRADUATES)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT, "in_progress")
    await _track(applicant, GRADUATES, "applied")
    await _link()
    assert await _tracked(applicant) == [(GRADUATES, FULL_TITLE, "applied")]
    assert await _open() == [(GRADUATES, FULL_TITLE, None)]


@pytest.mark.anyio
async def test_an_application_just_started_waits(database) -> None:
    await _store(*COPIES)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT, "in_progress", hours_ago=0)
    await _track(applicant, SIMPLIFY, "applied")
    await _link()
    assert sorted(stage for *_, stage in await _tracked(applicant)) == ["applied", "in_progress"]
    await _run("UPDATE job_applications SET created_at = now() - interval '2 hours'")
    await _link()
    assert await _tracked(applicant) == [(GRADUATES, FULL_TITLE, "applied")]


@pytest.mark.anyio
async def test_copies_an_admin_restored_stay_apart(database) -> None:
    await _store(*COPIES)
    applicant = await _applicant()
    await _track(applicant, JOBRIGHT, "in_progress")
    await _track(applicant, SIMPLIFY, "applied")
    await _run("INSERT INTO job_merges (kept_id, dropped_id, was_status, restored_at)"
               " SELECT s.id, j.id, 'published', now() FROM job_postings s, job_postings j"
               " WHERE s.apply_url = :simplify AND j.apply_url = :jobright", simplify=SIMPLIFY, jobright=JOBRIGHT)
    await _link()
    assert len(await _tracked(applicant)) == 2


@pytest.mark.anyio
async def test_a_posting_an_admin_closed_stays_closed(database) -> None:
    await _store(*COPIES)
    await _run("UPDATE job_postings SET status = 'closed', closed_reason = 'closed_by_admin' WHERE apply_url = :url",
               url=SIMPLIFY)
    assert await _link() == 0
    assert (JOBRIGHT, FULL_TITLE, "jobright") in await _open()


@pytest.mark.anyio
async def test_a_list_job_takes_the_employers_title(database) -> None:
    await _store(COPIES[0])
    before = await _run("SELECT id FROM job_postings")
    assert await _link() == 1
    assert await _open() == [(GRADUATES, FULL_TITLE, None)]
    assert await _run("SELECT id FROM job_postings") == before


@pytest.mark.anyio
@pytest.mark.parametrize(("title", "student", "on_board"), [
    ("Software Engineer, New Grad", False, "Software Engineer "),
    ("Software Engineer Intern", True, "Software Engineer - Winter Program"),
    ("Software Engineer Intern - Summer 2027", True, "Software Engineer Intern"),
])
async def test_a_list_keeps_a_title_that_says_the_same_or_more(database, title, student, on_board) -> None:
    await _store(_listed("simplify", PLAIN, title, student=student))
    seen = {"meow": BoardPostings([Posting(PLAIN, on_board, "New York City", None)], False)}
    assert await _link(seen) == 0
    assert await _open() == [(PLAIN, title, "simplify")]


@pytest.mark.anyio
async def test_two_postings_sharing_a_short_title_take_their_own(database) -> None:
    await _store(_listed("simplify", GRADUATES, "Software Engineer"), _listed("simplify", PLAIN, "Software Engineer"))
    seen = {"meow": BoardPostings([
        Posting(GRADUATES, "Software Engineer, New Grad 2027", "New York City", None),
        Posting(PLAIN, "Software Engineer", "New York City", None),
    ], False)}
    assert await _link(seen) == 1
    assert await _open() == [(GRADUATES, "Software Engineer, New Grad 2027", None),
                             (PLAIN, "Software Engineer", "simplify")]


@pytest.mark.anyio
async def test_postings_the_employer_titles_alike_keep_the_words_that_tell_them_apart(database) -> None:
    await _store(_listed("simplify", GRADUATES, "Localization Research Engineer"),
                 _listed("simplify", PLAIN, "Reconstruction Research Engineer"))
    seen = {"meow": BoardPostings([
        Posting(GRADUATES, "R&D Engineer", "New York City", None), Posting(PLAIN, "R&D Engineer", "New York City", None),
    ], False)}
    assert await _link(seen) == 0
    assert sorted(title for _, title, _ in await _open()) == [
        "Localization Research Engineer", "Reconstruction Research Engineer"]
