"""Several openings of one job on one board, as one card (#729,
app/queries/jobs/openings.py): the pure grouping rules, then GET /jobs and
GET /jobs/count against real Postgres."""

import datetime
import uuid

import httpx
import pytest
from sqlalchemy import text

from app.db import get_engine
from app.deps import get_signed_in_applicant_id
from app.main import app
from app.queries.jobs.openings import (
    MAX_LISTED,
    Row,
    group_openings,
    number_of,
    opening_key,
)
from app.schemas.jobs import JobListing
from app.scripts.import_jobs import import_feed

KONG = "https://job-boards.greenhouse.io/kong/jobs/{}"
TITLE = "Account Development Representative"
PLACE = "Chicago, IL"


def _row(url: str, title: str = TITLE, place: str | None = PLACE, company: str = "Kong", hours: int = 1) -> Row:
    posted = datetime.datetime(2026, 12, 31, 12, tzinfo=datetime.UTC) - datetime.timedelta(hours=hours)
    return Row(uuid.uuid5(uuid.NAMESPACE_URL, url), company, title, place, url, posted)


# The rules, with no database.


def test_openings_share_company_board_title_and_place():
    one, two = _row(KONG.format(1)), _row(KONG.format(2), title="Account Development Representative ")
    assert opening_key(one) == opening_key(two)
    # Greenhouse's two hosts are one board.
    assert opening_key(_row("https://boards.greenhouse.io/kong/jobs/3")) == opening_key(one)


@pytest.mark.parametrize("other", [
    _row("https://job-boards.greenhouse.io/kongcampus/jobs/2"),  # another of Kong's boards
    _row(KONG.format(2), place="Austin, TX"),  # another place
    _row(KONG.format(2), title="Senior Account Development Representative"),
    _row(KONG.format(2), company="Kong Inc"),  # another company's name
])
def test_anything_else_is_another_job(other):
    assert opening_key(other) != opening_key(_row(KONG.format(1)))


def test_groups_keep_the_order_they_came_in_and_leave_a_lone_job_out():
    rows = [_row(KONG.format(1)), _row(KONG.format(9), title="Engineer"), _row(KONG.format(2)), _row(KONG.format(3))]
    groups = group_openings(rows)
    assert rows[1].id not in groups
    assert [r.id for r in groups[rows[0].id]] == [rows[0].id, rows[2].id, rows[3].id]
    assert groups[rows[0].id] is groups[rows[3].id]


@pytest.mark.parametrize(("url", "number"), [
    (KONG.format(5517453008), "5517453008"),
    # The link's own spelling, though posting_key lowers it to compare.
    ("https://safelite.wd5.myworkdayjobs.com/en-US/Safelite/job/Columbus-OH/Auto-Glass-Tech_R12345", "R12345"),
    # A UUID is not something a person picks by.
    ("https://jobs.lever.co/acme/6f1c0e2a-3b4d-4e5f-8a9b-0c1d2e3f4a5b", None),
    ("https://careers.example.com/jobs/sales", None),
])
def test_an_openings_number(url, number):
    assert number_of(url) == number


# GET /jobs against Postgres.


def _listing(url: str, hours: int, title: str = TITLE, place: str = PLACE) -> JobListing:
    posted = datetime.datetime.now(datetime.UTC) - datetime.timedelta(hours=hours)
    return JobListing(
        id=url, title=title, company="Kong", apply_url=url, experience_level="new_grad", job_type="full_time",
        work_style="onsite", location=place, posted_at=posted.isoformat(), logo_url=None,
        description="Book meetings.",
    )


async def _store(*listings: JobListing) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, list(listings), close_missing=False)


async def _client():
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


# Greenhouse posting numbers, as a board writes them.
FOUR = [KONG.format(n) for n in (7412001, 7412002, 7412003, 7412004)]


@pytest.mark.anyio
async def test_the_feed_names_each_opening_and_still_counts_postings(database):
    await _store(
        *(_listing(url, hours) for hours, url in enumerate(FOUR, start=1)),
        _listing(KONG.format(2001), 5, place="Austin, TX"),
        _listing("https://job-boards.greenhouse.io/kongcampus/jobs/3001", 6),
    )
    async with await _client() as client:
        jobs = (await client.get("/jobs")).json()
        count = (await client.get("/jobs/count")).json()["jobs"]
        page = (await client.get("/jobs", params={"limit": 2, "offset": 2})).json()
    # Every posting is still its own listing, and counted as one.
    assert len(jobs) == count == 6
    by_url = {job["apply_url"]: job for job in jobs}
    openings = by_url[FOUR[0]]["openings"]
    assert [o["apply_url"] for o in openings] == FOUR  # newest first, as the feed
    assert [o["number"] for o in openings] == ["7412001", "7412002", "7412003", "7412004"]
    assert all(by_url[url]["openings"] == openings and by_url[url]["openings_total"] == 4 for url in FOUR)
    # Another place, another board: other jobs, each alone.
    for url in (KONG.format(2001), "https://job-boards.greenhouse.io/kongcampus/jobs/3001"):
        assert (by_url[url]["openings"], by_url[url]["openings_total"]) == (None, None)
    # A later page names the openings on the page before it.
    assert [job["apply_url"] for job in page] == FOUR[2:]
    assert all(job["openings"] == openings for job in page)


@pytest.mark.anyio
async def test_an_opening_the_person_saved_is_not_among_them(database):
    await _store(*(_listing(url, hours) for hours, url in enumerate(FOUR[:3], start=1)))
    person = uuid.uuid4()
    async with get_engine().begin() as conn:
        await conn.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": person})
        await conn.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam Seeker')"),
            {"id": person, "email": f"{person}@example.com"},
        )
        await conn.execute(
            text("INSERT INTO job_applications (applicant_id, job_id, stage)"
                 " SELECT :a, id, 'saved' FROM job_postings WHERE apply_url = :url"),
            {"a": person, "url": FOUR[0]},
        )
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: person
    try:
        async with await _client() as client:
            jobs = (await client.get("/jobs")).json()
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)
    assert [job["apply_url"] for job in jobs] == FOUR[1:3]
    assert [o["apply_url"] for o in jobs[0]["openings"]] == FOUR[1:3]
    assert jobs[0]["openings_total"] == 2


@pytest.mark.anyio
async def test_a_long_list_names_the_first_ones_and_counts_them_all(database):
    urls = [KONG.format(5000 + n) for n in range(MAX_LISTED + 5)]
    await _store(*(_listing(url, hours) for hours, url in enumerate(urls, start=1)))
    async with await _client() as client:
        jobs = (await client.get("/jobs", params={"limit": 3})).json()
    assert [o["apply_url"] for o in jobs[0]["openings"]] == urls[:MAX_LISTED]
    assert jobs[0]["openings_total"] == MAX_LISTED + 5
