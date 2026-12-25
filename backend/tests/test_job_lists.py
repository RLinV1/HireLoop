"""Simplify's and Jobright's lists as jobs of their own (app/scraper/lists.py):
a board's job wins, Simplify's employer link wins over Jobright's, and only a
list read whole closes its jobs. Against real Postgres (backend/CLAUDE.md,
Tests)."""

from dataclasses import replace

import pytest
from sqlalchemy import text
from workit_scraper.lists import Listed, ListRead

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.lists import posting_key, refresh_lists, to_listing
from app.scraper.same_job import Posting
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

ASHBY = "https://jobs.ashbyhq.com/acme/3fba1c39-c5cb-47d7-9ad2-1cec4d7e9d0c"


def _simplify(url: str, title: str = "Software Engineer Intern", company: str = "Acme") -> Listed:
    return Listed(source="simplify", title=title, company=company, apply_url=url, student=True,
                  locations=("Austin, TX",), posted_at="2026-12-01T00:00:00+00:00",
                  start_term="Summer 2027")


def _jobright(url: str, title: str = "Software Engineer", company: str = "Globex") -> Listed:
    return Listed(source="jobright", title=title, company=company, apply_url=url, student=False,
                  locations=("Plano, TX, United States",), posted_at="2026-12-11T00:00:00+00:00",
                  work_style="hybrid", company_domain="globex.com")


JR = "https://jobright.ai/jobs/info/"
GH = "https://boards.greenhouse.io/globex/jobs/"


def _seen(*postings: Posting, company: str = "globex") -> dict[str, list[Posting]]:
    return {company: list(postings)}


def _on_board(number: int, title: str = "Software Engineer", location: str | None = "Plano, TX",
              posted_at: str | None = "2026-12-09T00:00:00+00:00") -> Posting:
    return Posting(f"{GH}{number}", title, location, posted_at)


def _reader(*jobs: Listed, complete=("simplify", "jobright")):
    return lambda: ListRead(jobs=list(jobs), complete=set(complete))


async def _board(url: str, title: str = "Backend Intern", company: str = "Initech",
                 level: str = "student") -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(
            id=url, title=title, company=company, apply_url=url, experience_level=level,
            job_type="internship" if level == "student" else "full_time", work_style="onsite", location="Austin, TX",
            posted_at="2026-12-01T00:00:00+00:00", logo_url=None, description="Build things.",
        )], close_missing=False)


async def _rows() -> dict[str, tuple]:
    async with get_engine().connect() as conn:
        rows = await conn.execute(text(
            "SELECT apply_url, source, status::text, closed_reason, experience_level::text"
            " FROM job_postings"))
        return {r.apply_url: (r.source, r.status, r.closed_reason, r.experience_level) for r in rows}


def test_posting_key_reads_one_posting_behind_two_link_shapes() -> None:
    assert posting_key(ASHBY + "/application?embed=true") == posting_key(ASHBY)
    assert posting_key("https://boards.greenhouse.io/acme/jobs/7012345") == posting_key(
        "https://job-boards.greenhouse.io/acme/jobs/7012345?gh_jid=7012345")
    # A Workday number is only unique within one company's site.
    assert posting_key("https://a.wd1.myworkdayjobs.com/x/job/Austin/SWE_R12345") != posting_key(
        "https://b.wd5.myworkdayjobs.com/x/job/Austin/SWE_R12345")
    assert posting_key("https://acme.com/careers") is None


async def test_lists_add_jobs_marked_with_their_source(database) -> None:
    summary = await refresh_lists(get_engine(), read=_reader(
        _simplify("https://amazon.jobs/en/jobs/10626785/sde-intern"),
        _jobright("https://jobright.ai/jobs/info/6b1c2bf0c556152b40920ecc"),
    ))
    assert summary["kept"] == 2
    rows = await _rows()
    assert rows["https://amazon.jobs/en/jobs/10626785/sde-intern"] == ("simplify", "published", None, "student")
    assert rows["https://jobright.ai/jobs/info/6b1c2bf0c556152b40920ecc"] == (
        "jobright", "published", None, "new_grad")


async def test_a_board_job_wins_by_link_number_or_title(database) -> None:
    await _board(ASHBY)
    await _board("https://boards.greenhouse.io/initech/jobs/555555", title="Data Intern", company="Initech")
    summary = await refresh_lists(get_engine(), read=_reader(
        _simplify(ASHBY + "/application?embed=true"),
        _simplify("https://initech.com/careers/data-intern", title="Data Intern", company="Initech, Inc."),
        _simplify(ASHBY.replace("acme", "acme2")[:-4] + "0000"),
    ))
    assert summary["duplicates"] == 2 and summary["kept"] == 1
    assert {s for s, *_ in (await _rows()).values()} == {None, "simplify"}


async def test_simplify_link_wins_over_jobright_for_the_same_job(database) -> None:
    summary = await refresh_lists(get_engine(), read=_reader(
        replace(_jobright("https://jobright.ai/jobs/info/aaa", title="SWE Intern", company="Acme"),
                locations=("Austin, TX, United States",)),
        _simplify("https://acme.com/jobs/12345", title="SWE Intern", company="Acme"),
    ))
    assert summary["kept"] == 1
    assert list(await _rows()) == ["https://acme.com/jobs/12345"]


async def test_only_a_list_read_whole_closes_its_jobs(database) -> None:
    one, two = "https://acme.com/jobs/11111", "https://jobright.ai/jobs/info/bbb"
    await refresh_lists(get_engine(), read=_reader(_simplify(one), _jobright(two)))
    # Next round: Simplify no longer lists it; Jobright's read failed.
    await refresh_lists(get_engine(), read=_reader(
        _simplify("https://acme.com/jobs/22222", title="Other"), complete=("simplify",)))
    rows = await _rows()
    assert rows[one][1:3] == ("closed", "gone_from_board")
    assert rows[two][1] == "published"


async def test_a_board_that_finds_the_job_claims_it(database) -> None:
    url = "https://job-boards.greenhouse.io/acme/jobs/7012345"
    other = "https://boards.greenhouse.io/acme/jobs/7099999"
    await refresh_lists(get_engine(), read=_reader(_simplify(url), _simplify(other, title="Other Intern")))
    # The board reads the first by the same link, the second by another shape.
    await _board(url, title="Software Engineer Intern", company="Acme")
    await _board("https://job-boards.greenhouse.io/acme/jobs/7099999", title="Other Intern", company="Acme")
    await refresh_lists(get_engine(), read=_reader(_simplify(url), _simplify(other, title="Other Intern")))
    rows = await _rows()
    assert rows[url][:2] == (None, "published")
    assert rows[other][:3] == ("simplify", "closed", "replaced")


async def test_a_board_feed_never_closes_a_list_job(database) -> None:
    await refresh_lists(get_engine(), read=_reader(_simplify("https://acme.com/jobs/33333")))
    async with get_engine().begin() as conn:
        await import_feed(conn, [JobListing(
            id="https://x.example/1", title="Intern", company="X", apply_url="https://x.example/1",
            experience_level="student", work_style=None, location=None, posted_at=None, logo_url=None,
        )], allow_mass_close=True)
    assert (await _rows())["https://acme.com/jobs/33333"][1] == "published"


async def _ids() -> dict[str, object]:
    async with get_engine().connect() as conn:
        return {r.apply_url: r.id for r in await conn.execute(text("SELECT id, apply_url FROM job_postings"))}


async def _facts(url: str):
    async with get_engine().connect() as conn:
        return (await conn.execute(text(
            "SELECT title, location_raw, posted_at::date::text AS posted, source, company_domain"
            " FROM job_postings WHERE apply_url = :url"), {"url": url})).one()


async def test_a_jobright_job_on_the_companys_board_gets_the_employers_link(database) -> None:
    job = _jobright(JR + "aaa")
    await refresh_lists(get_engine(), read=_reader(job))
    before = (await _ids())[job.apply_url]

    summary = await refresh_lists(get_engine(), read=_reader(job), seen=_seen(
        _on_board(700001), _on_board(700002, "Software Engineer (Starship)")))
    assert (summary["direct"], summary["closed"]) == (1, 0)
    assert await _ids() == {f"{GH}700001": before}
    assert (await _rows())[f"{GH}700001"][:2] == (None, "published")
    facts = await _facts(f"{GH}700001")
    assert (facts.title, facts.posted, facts.source, facts.company_domain) == (
        "Software Engineer", "2026-12-09", None, "globex.com")

    for seen in (None, _seen(_on_board(700001))):
        summary = await refresh_lists(get_engine(), read=_reader(job), seen=seen)
        assert (summary["duplicates"], summary["closed"]) == (1, 0)
        assert await _ids() == {f"{GH}700001": before}


async def test_a_new_jobright_job_can_start_with_the_employers_link(database) -> None:
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")),
                        seen=_seen(_on_board(700001, posted_at=None)))
    assert list(await _ids()) == [f"{GH}700001"]
    assert (await _facts(f"{GH}700001")).posted == "2026-12-11"


@pytest.mark.parametrize("postings", [
    [_on_board(700001), _on_board(700002)],
    [_on_board(700001), _on_board(700002, location=None)],
    [_on_board(700001, location="Seattle, WA")],
    [_on_board(700001, "Software Engineer (Starship)")],
    [_on_board(700001, "Senior Software Engineer")],
    [_on_board(700001, "Software Engineer, New Grad")],
    [],
])
async def test_any_doubt_keeps_the_jobright_link(database, postings) -> None:
    summary = await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")), seen=_seen(*postings))
    assert summary["direct"] == 0
    assert (await _rows())[JR + "aaa"][:2] == ("jobright", "published")


async def test_one_posting_behind_two_link_shapes_is_one_match(database) -> None:
    other = _on_board(700001)._replace(apply_url="https://job-boards.greenhouse.io/globex/jobs/700001")
    summary = await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")),
                                  seen=_seen(_on_board(700001), other))
    assert summary["direct"] == 1


async def test_a_relisting_never_takes_a_second_row_for_one_posting(database) -> None:
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")))
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa"), _jobright(JR + "bbb")),
                        seen=_seen(_on_board(700001)))
    assert [url for url, row in (await _rows()).items() if row[1] == "published"] == [f"{GH}700001"]


async def test_a_job_its_board_closed_does_not_come_back_from_jobright(database) -> None:
    job = _jobright(JR + "aaa")
    await refresh_lists(get_engine(), read=_reader(job), seen=_seen(_on_board(700001)))
    async with get_engine().begin() as conn:
        await conn.execute(text("UPDATE job_postings SET status = 'closed', closes_at = '2026-12-14',"
                                " closed_reason = 'gone_from_board'"))
    await refresh_lists(get_engine(), read=_reader(job))
    assert (await _rows())[f"{GH}700001"][1] == "closed" and len(await _rows()) == 1

    fresh = replace(job, apply_url=JR + "ccc", posted_at="2026-12-15T00:00:00+00:00")
    await refresh_lists(get_engine(), read=_reader(fresh))
    assert (await _rows())[JR + "ccc"][1] == "published"


async def test_a_job_back_on_its_board_opens_again(database) -> None:
    job = _jobright(JR + "aaa")
    await refresh_lists(get_engine(), read=_reader(job), seen=_seen(_on_board(700001)))
    async with get_engine().begin() as conn:
        await conn.execute(text("UPDATE job_postings SET status = 'closed', closes_at = '2026-12-14',"
                                " closed_reason = 'gone_from_board'"))
    summary = await refresh_lists(get_engine(), read=_reader(job, _jobright(JR + "bbb")),
                                  seen=_seen(_on_board(700001)))
    assert summary["direct"] == 1
    assert (await _rows())[f"{GH}700001"][:3] == (None, "published", None)


async def test_a_job_a_user_added_by_link_hides_no_list_job(database) -> None:
    link = f"{GH}700001"
    async with get_engine().begin() as conn:
        await conn.execute(text(
            "INSERT INTO job_postings (title, company_name, apply_url, status, added_by_student)"
            " VALUES ('Software Engineer', 'Globex', :url, 'published', true)"), {"url": link})
    job = _jobright(JR + "aaa")
    await refresh_lists(get_engine(), read=_reader(job))
    assert (await _rows())[job.apply_url][:2] == ("jobright", "published")

    await refresh_lists(get_engine(), read=_reader(job), seen=_seen(_on_board(700001)))
    rows = await _rows()
    assert rows[link][:2] == (None, "published")
    assert rows[job.apply_url][1:3] == ("closed", "replaced")


async def test_simplifys_link_to_the_same_posting_wins(database) -> None:
    simplify = replace(_simplify(f"{GH}700001/apply", title="Engineer, Payments", company="Globex"), student=False)
    summary = await refresh_lists(get_engine(), read=_reader(simplify, _jobright(JR + "aaa")),
                                  seen=_seen(_on_board(700001)))
    assert (summary["kept"], summary["direct"], summary["duplicates"]) == (1, 0, 1)


async def test_a_simplify_or_board_copy_wins_over_a_near_jobright_title(database) -> None:
    await _board(f"{GH}800001", title="Software Engineer New Grad", company="Globex",
                 level="new_grad")
    summary = await refresh_lists(get_engine(), read=_reader(
        replace(_jobright(JR + "aaa", title="New Grad Software Engineer (Onsite)"),
                locations=("Austin, TX, United States",)),
        _jobright(JR + "bbb", title="Embedded Software Engineer Intern - Summer 2027", company="Acme"),
        replace(_simplify("https://acme.com/jobs/12345", title="Embedded Software Engineer Intern"),
                locations=("Austin, TX", "Plano, TX")),
        _jobright(JR + "ccc", title="Firmware Engineer Intern", company="Acme"),
    ))
    assert summary["duplicates"] == 2
    assert set(await _rows()) == {
        f"{GH}800001", "https://acme.com/jobs/12345", JR + "ccc"}


async def test_the_same_title_in_another_city_is_another_job(database) -> None:
    await refresh_lists(get_engine(), read=_reader(
        _simplify("https://acme.com/jobs/12345", title="SWE Intern"),
        replace(_jobright(JR + "aaa", title="SWE Intern", company="Acme"), student=True),
    ))
    assert len(await _rows()) == 2


async def test_jobrights_copies_of_one_job_are_one_with_all_places(database) -> None:
    def copy(number: str, place: str, day: str) -> Listed:
        return replace(_jobright(JR + number), locations=(place,), posted_at=f"2026-12-{day}T00:00:00+00:00")

    first = copy("aaa", "Plano, TX, United States", "11")
    await refresh_lists(get_engine(), read=_reader(first))
    copies = [copy("ccc", "Austin, TX, United States", "08"),
              copy("bbb", "Plano, TX, United States", "05"), first]
    summary = await refresh_lists(get_engine(), read=_reader(*copies))
    assert summary["kept"] == 1
    assert [url for url, row in (await _rows()).items() if row[1] == "published"] == [first.apply_url]
    facts = await _facts(first.apply_url)
    assert facts.location_raw == "Austin, TX, United States; Plano, TX, United States"
    assert facts.posted == "2026-12-08"


async def test_copies_already_stored_apart_close_as_replaced(database) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(_jobright(JR + x)) for x in ("aaa", "bbb")], close_missing=False)
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa"), _jobright(JR + "bbb")))
    assert sorted(row[1:3] for row in (await _rows()).values()) == [
        ("closed", "replaced"), ("published", None)]


async def test_a_stored_date_is_corrected_the_next_round(database) -> None:
    job = _jobright(JR + "aaa")
    await refresh_lists(get_engine(), read=_reader(job))
    await refresh_lists(get_engine(), read=_reader(replace(job, posted_at="2026-08-02T00:00:00+00:00")))
    assert (await _facts(job.apply_url)).posted == "2026-08-02"
