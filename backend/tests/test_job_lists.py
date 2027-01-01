"""Simplify's and Jobright's lists as jobs of their own (app/scraper/lists.py):
a board's job wins, Simplify's employer link wins over Jobright's, and only a
list read whole closes its jobs. Against real Postgres (backend/CLAUDE.md,
Tests)."""

import datetime as dt
import uuid
from dataclasses import replace

import pytest
from sqlalchemy import text
from workit_scraper.details import Pay
from workit_scraper.lists import Listed, ListRead

from app.db import get_engine
from app.schemas.jobs import JobListing
from app.scraper.lists import (
    history_since,
    link_employers,
    posting_key,
    refresh_lists,
    to_listing,
    without_old,
)
from app.scraper.same_job import BoardPostings, Posting
from app.scraper.worker import _build_resolvers
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio


@pytest.fixture(autouse=True)
def _any_age(monkeypatch):
    monkeypatch.setattr("app.scraper.lists.window_opens", lambda: None)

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


def _seen(*postings: Posting, company: str = "globex") -> dict[str, BoardPostings]:
    return {company: BoardPostings(list(postings), windowed=False)}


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
    # An iCIMS number can be short, and its title's slug can hold a longer one.
    assert posting_key("https://careers-acme.icims.com/jobs/1234/analyst-req-98765/job") == posting_key(
        "https://careers-acme.icims.com/jobs/1234/login")


KLA = "https://kla.wd1.myworkdayjobs.com"
ORACLE = "https://elxb.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites"
ADP = "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=3e0b4a5d-028d-41c6-be9e-a5b222313f88"
FEDEX = "https://freight.wd108.myworkdayjobs.com/fxf_external_career_site/job/FXF-USUSAFXFEPHPhiladelphia-PA"


@pytest.mark.parametrize(("one", "other"), [
    (f"{KLA}/UR/job/Ann-Arbor-MI/Research-Intern---Coating_2642033", f"{KLA}/annarbor/job/x/Research-Intern_2642033-1"),
    ("https://wd108.myworkdaysite.com/recruiting/tepa/Tepa/job/Denver-CO/Data-Analyst-Intern_R-00274",
     "https://tepa.wd108.myworkdayjobs.com/en-US/tepa/job/Denver-CO/Data-Analyst-Intern_R-00274/apply"),
    ("https://neboagency.applytojob.com/apply/LjpaOqetOU",
     "https://neboagency.applytojob.com/apply/LjpaOqetOU/Full-Stack-Engineering-Intern"),
    ("https://apply.workable.com/bask-health-1/j/E81C7F7D3B/", "https://apply.workable.com/bask-health-1/j/E81C7F7D3B/apply"),
    (f"{ORACLE}/CX/job/2390", f"{ORACLE}/CX_1/job/2390/"),
])
def test_one_posting_behind_two_links_has_one_key(one, other) -> None:
    assert posting_key(one) == posting_key(other) is not None


@pytest.mark.parametrize(("one", "other"), [
    (f"{ADP}&jobId=9201855906070_1", f"{ADP}&jobId=9201855928831_1"),
    (f"{ADP}&jobId=9201855906070_1", f"{ADP}&jobId=9201855906070_2"),
    (f"{FEDEX}/XMLNAME-10189--Driver-Apprentice-City_RC7114", f"{FEDEX}/XMLNAME-10189--Driver-Apprentice-City_RC7135"),
    (f"{KLA}/x/job/y/Designer_R-20261216-0011", f"{KLA}/x/job/y/Designer_R-20261216-0015"),
    (f"{KLA}/x/job/y/Analyst_R-5", f"{KLA}/x/job/y/Analyst_R-6"),
    (f"{KLA}/x/job/y/Analyst_JR_12345_1", f"{KLA}/x/job/y/Analyst_JR_12346_1"),
    (f"{KLA}/x/job/y/Analyst_JR26-75", f"{KLA}/x/job/y/Analyst_JR26-76"),
    ("https://acme.taleo.net/careersection/ex/jobdetail.ftl?job=260007TY",
     "https://acme.taleo.net/careersection/ex/jobdetail.ftl?job=260007U0"),
    ("https://jobs.jobvite.com/acme/job/oXAPAfwG", "https://jobs.jobvite.com/acme/job/oxAPAfwg"),
])
def test_two_postings_on_one_site_have_two_keys(one, other) -> None:
    assert None is not posting_key(one) != posting_key(other) is not None


def test_a_link_that_names_only_the_company_has_no_key() -> None:
    assert posting_key(f"{ADP}&jobId=618478") is None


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


async def test_one_lists_own_repeats_are_one_job(database) -> None:
    site = "https://acme.wd5.myworkdayjobs.com/"
    held = site + "campus/job/x/SWE-Intern_R-125692"
    other = site + "campus/job/x/SWE-Intern_R-125700"
    summary = await refresh_lists(get_engine(), read=_reader(
        _simplify(held),
        _simplify(site + "en-US/careers/job/x/Software-Intern_R-125692-1", title="Software Intern"),
        _simplify("https://acme.com/careers/intern"),
        _simplify(other),
    ))
    assert (summary["kept"], summary["duplicates"]) == (2, 2)
    assert await _open() == [held, other]


async def test_two_adp_jobs_of_one_company_are_both_listed(database) -> None:
    jobs = [f"{ADP}&jobId=9201855906070_1", f"{ADP}&jobId=9201855928831_1"]
    await refresh_lists(get_engine(), read=_reader(
        _simplify(jobs[0], title="Data Intern"), _simplify(jobs[1], title="Sales Intern")))
    assert await _open() == jobs


async def test_simplify_wins_over_speedyapply_and_both_over_jobright(database) -> None:
    site = "https://acme.wd5.myworkdayjobs.com/"
    held = site + "campus/job/x/SWE-Intern_JR123456"
    only = replace(_simplify(site + "campus/job/x/Data-Intern_JR777777", title="Data Intern"),
                   source="speedyapply", pay=Pay("USD", 50, 50, "hour"))
    summary = await refresh_lists(get_engine(), read=_reader(
        replace(_jobright(JR + "aaa", title="Data Intern", company="Acme"),
                locations=("Austin, TX, United States",)),
        replace(only, title="Software Engineer Intern - AI",
                apply_url=site + "en-US/campus/job/x/SWE-Intern_JR123456-1"),
        replace(only, title="Software Engineer Intern", apply_url="https://acme.com/careers/intern"),
        only,
        _simplify(held),
        complete=("simplify", "speedyapply", "jobright"),
    ))
    assert {url: row[0] for url, row in (await _rows()).items()} == {
        held: "simplify", only.apply_url: "speedyapply"}
    assert (summary["kept"], summary["duplicates"]) == (2, 3)
    async with get_engine().connect() as conn:
        pay = (await conn.execute(text(
            "SELECT salary_min, salary_max, salary_period::text FROM job_postings"
            " WHERE source = 'speedyapply'"))).one()
    assert tuple(pay) == (50, 50, "hour")


async def test_a_board_job_wins_over_speedyapplys(database) -> None:
    await _board(ASHBY)
    job = replace(_simplify(ASHBY + "/application"), source="speedyapply")
    summary = await refresh_lists(get_engine(), read=_reader(job, complete=("speedyapply",)))
    assert (summary["kept"], summary["duplicates"]) == (0, 1)
    assert list(await _rows()) == [ASHBY]


def _full_time(url: str, title: str = "Data Analyst", **changes) -> Listed:
    return replace(Listed(source="careerkernel", title=title, company="Acme", apply_url=url, student=False,
                          locations=("Austin, TX",), posted_at="2026-12-01T00:00:00+00:00", level=None), **changes)


async def _levels() -> dict:
    async with get_engine().connect() as conn:
        found = await conn.execute(text("SELECT title, experience_level::text, job_type::text FROM job_postings"))
        return {title: (level, kind) for title, level, kind in found}


async def test_a_job_keeps_the_level_its_list_states(database) -> None:
    site = "https://acme.com/jobs/"
    await refresh_lists(get_engine(), read=_reader(
        _full_time(site + "11111", "Data Analyst"),
        _full_time(site + "22222", "Senior Data Analyst", level="experienced"),
        _full_time(site + "33333", "Graduate Data Engineer", level="new_grad"),
        _full_time(site + "44444", "Data Intern", student=True, level="student"),
        _full_time(site + "55555", "Cashier - Part-Time"),
        complete=("careerkernel",),
    ))
    assert await _levels() == {
        "Data Analyst": (None, "full_time"),
        "Senior Data Analyst": ("experienced", "full_time"),
        "Graduate Data Engineer": ("new_grad", "full_time"),
        "Data Intern": ("student", "internship"),
        "Cashier - Part-Time": (None, "part_time"),
    }


async def test_a_job_stating_no_level_is_not_the_new_grad_one(database) -> None:
    graduate = _full_time("https://acme.com/jobs/11111", "Data Analyst, New Grad", source="simplify",
                          level="new_grad")
    plain = _full_time("https://acme.wd5.myworkdayjobs.com/c/job/x/Data-Analyst_R22222")
    again = replace(plain, apply_url="https://careers.acme.com/33333")
    summary = await refresh_lists(get_engine(), read=_reader(
        graduate, plain, again, complete=("simplify", "careerkernel")))
    assert set(await _rows()) == {graduate.apply_url, plain.apply_url}
    assert summary["duplicates"] == 1


async def test_careerkernel_dropping_an_old_job_does_not_close_it(database) -> None:
    now = dt.datetime.now(dt.UTC)
    old = _full_time("https://acme.com/jobs/11111", posted_at=(now - dt.timedelta(days=14)).isoformat())
    new = _full_time("https://acme.com/jobs/22222", "Engineer", posted_at=(now - dt.timedelta(days=3)).isoformat())
    stale = _full_time("https://acme.com/jobs/33333", "Nurse", posted_at=(now - dt.timedelta(days=130)).isoformat())
    kept = _full_time("https://acme.com/jobs/44444", "Welder")
    await refresh_lists(get_engine(), read=_reader(old, new, stale, kept, complete=("careerkernel",)))
    await refresh_lists(get_engine(), read=_reader(kept, complete=("careerkernel",)))
    status = {url: row[1] for url, row in (await _rows()).items()}
    assert status == {old.apply_url: "published", new.apply_url: "closed", stale.apply_url: "closed",
                      kept.apply_url: "published"}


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


async def _link(seen: dict[str, BoardPostings]) -> int:
    async with get_engine().begin() as conn:
        resolver, _ = await _build_resolvers(conn)
        return await link_employers(conn, seen, resolver)


async def test_a_stored_jobright_job_gets_the_employers_link_before_the_lists_are_read(database) -> None:
    job, other = _jobright(JR + "aaa"), _jobright(JR + "bbb", company="Initrode")
    await refresh_lists(get_engine(), read=_reader(job, other))
    before = await _ids()

    seen = _seen(_on_board(700001), _on_board(700002, "Software Engineer (Starship)"))
    assert await _link(seen) == 1
    assert await _ids() == {f"{GH}700001": before[job.apply_url], other.apply_url: before[other.apply_url]}
    facts = await _facts(f"{GH}700001")
    assert (facts.title, facts.posted, facts.source, facts.company_domain) == (
        "Software Engineer", "2026-12-09", None, "globex.com")
    assert await _link(seen) == 0

    summary = await refresh_lists(get_engine(), read=_reader(job, other), seen=seen)
    assert (summary["direct"], summary["duplicates"], summary["closed"]) == (0, 1, 0)
    assert (await _ids())[f"{GH}700001"] == before[job.apply_url]


@pytest.mark.parametrize("postings", [
    [_on_board(700001), _on_board(700002)],
    [_on_board(700001, location="Austin, TX")],
    [_on_board(700001, posted_at="2026-12-14T00:00:00+00:00")],
    [],
])
async def test_a_stored_jobright_job_in_doubt_keeps_its_link(database, postings) -> None:
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")))
    assert await _link(_seen(*postings)) == 0
    assert list(await _ids()) == [JR + "aaa"]


async def test_a_jobright_job_joins_the_job_its_board_already_has(database) -> None:
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")))
    await _board(f"{GH}700001", "Software Engineer", "Globex", "new_grad")
    assert await _link(_seen(_on_board(700001))) == 0
    rows = await _rows()
    assert rows[f"{GH}700001"][:2] == (None, "published")
    assert rows[JR + "aaa"][1:3] == ("closed", "replaced")


async def test_the_saved_copy_gets_the_link_when_two_stored_copies_fit(database) -> None:
    urls = [JR + "aaa", JR + "bbb"]
    await refresh_lists(get_engine(), read=_reader(_jobright(urls[0])))
    await _save(urls[0])
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(_jobright(urls[1]))], close_missing=False)
    before = await _ids()
    assert await _link(_seen(_on_board(700001))) == 1
    assert (await _ids())[f"{GH}700001"] == before[urls[0]]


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


def _copy(number: str, place: str = "Plano, TX, United States", day: str = "11") -> Listed:
    return replace(_jobright(JR + number), locations=(place,), posted_at=f"2026-12-{day}T00:00:00+00:00")


async def _open() -> list[str]:
    return sorted(url for url, row in (await _rows()).items() if row[1] == "published")


async def _save(url: str) -> None:
    applicant = uuid.uuid4()
    async with get_engine().begin() as conn:
        await conn.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant})
        await conn.execute(text("INSERT INTO applicant_profiles (id, email, full_name)"
                                " VALUES (:id, :email, 'Sam Seeker')"),
                           {"id": applicant, "email": f"{applicant}@example.com"})
        await conn.execute(text("INSERT INTO job_applications (applicant_id, job_id, stage)"
                                " SELECT :a, id, 'saved' FROM job_postings WHERE apply_url = :url"),
                           {"a": applicant, "url": url})


async def test_jobrights_copies_in_one_place_are_one_job_from_its_first_listing(database) -> None:
    first = _copy("aaa")
    await refresh_lists(get_engine(), read=_reader(first))
    summary = await refresh_lists(get_engine(), read=_reader(_copy("bbb", day="05"), first))
    assert summary["kept"] == 1
    assert await _open() == [first.apply_url]
    facts = await _facts(first.apply_url)
    assert (facts.location_raw, facts.posted) == ("Plano, TX, United States", "2026-12-05")


async def test_jobrights_copies_in_two_cities_are_two_jobs(database) -> None:
    await refresh_lists(get_engine(), read=_reader(
        _copy("aaa"), _copy("bbb", "Austin, TX, United States"), _copy("ccc", "United States")))
    assert len(await _open()) == 2


async def test_the_copy_a_user_saved_stays_open(database) -> None:
    urls = [JR + number for number in ("aaa", "bbb", "ccc")]
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(_jobright(url)) for url in urls], close_missing=False)
    await _save(urls[0])
    for _ in range(2):
        await refresh_lists(get_engine(), read=_reader(*map(_jobright, urls)))
        assert await _open() == urls[:1]


async def test_jobright_copies_two_users_saved_become_one(database) -> None:
    urls = [JR + number for number in ("aaa", "bbb", "ccc")]
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(_jobright(url)) for url in urls], close_missing=False)
    await _save(urls[0])
    await _save(urls[2])
    await refresh_lists(get_engine(), read=_reader(*map(_jobright, urls)))
    assert await _open() == [urls[0]]


@pytest.mark.parametrize("saved", [True, False])
async def test_a_saved_job_takes_the_boards_link(database, saved) -> None:
    job = replace(_jobright(JR + "aaa"), locations=("Austin, TX, United States",))
    await refresh_lists(get_engine(), read=_reader(job))
    mine = (await _ids())[job.apply_url]
    if saved:
        await _save(job.apply_url)
    board = f"{GH}700001"
    await _board(board, "Software Engineer", "Globex", "new_grad")
    for read in (_reader(job), _reader(_jobright(JR + "bbb", "Data Analyst"))):
        await refresh_lists(get_engine(), read=read)
        assert [url for url in await _open() if url != JR + "bbb"] == [board]
        assert ((await _ids())[board] == mine) is saved
    async with get_engine().begin() as conn:
        await conn.execute(text("UPDATE job_postings SET status = 'closed' WHERE apply_url = :url"), {"url": board})
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "bbb", "Data Analyst")))
    assert job.apply_url not in await _open()


LOOP = "https://ats.rippling.com/loop/jobs/533fb89e-0bd4-46d9-aaed-63c0391a9ee2"


def _loop() -> tuple[Listed, Listed]:
    jobright = replace(_jobright(JR + "aaa", "2027 New Grad / AI Software Engineer (NY)", "Loop"),
                       locations=("New York, NY, United States",), company_domain="loop.com", level="new_grad")
    simplify = replace(_simplify(LOOP, "AI Software Engineer New Grad", "Loop"), student=False,
                       locations=("NYC",), level="new_grad", start_term=None)
    return jobright, simplify


async def test_jobrights_copy_with_its_city_in_the_title_is_simplifys_job(database) -> None:
    await refresh_lists(get_engine(), read=_reader(*_loop()))
    assert await _open() == [LOOP]


@pytest.mark.parametrize("stored_apart", [False, True])
async def test_a_saved_jobright_job_takes_simplifys_link(database, stored_apart) -> None:
    jobright, simplify = _loop()
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(job) for job in _loop()[:1 + stored_apart]], close_missing=False)
    await _save(jobright.apply_url)
    mine = (await _ids())[jobright.apply_url]
    for _ in range(2):
        await refresh_lists(get_engine(), read=_reader(jobright, simplify))
        assert await _open() == [LOOP]
        assert (await _ids())[LOOP] == mine
        assert (await _rows())[LOOP][0] == "simplify"


async def test_a_closed_saved_job_does_not_close_the_boards(database) -> None:
    jobright, simplify = _loop()
    async with get_engine().begin() as conn:
        board = to_listing(simplify).model_copy(update={"source": None})
        await import_feed(conn, [to_listing(jobright), board], close_missing=False)
        await conn.execute(text("UPDATE job_postings SET status = 'closed', closes_at = '2026-12-14',"
                                " closed_reason = 'gone_from_board' WHERE apply_url = :url"),
                           {"url": jobright.apply_url})
    await _save(jobright.apply_url)
    mine = (await _ids())[jobright.apply_url]
    await refresh_lists(get_engine(), read=_reader(jobright))
    assert await _open() == [LOOP]
    assert (await _ids())[LOOP] == mine
    assert (await _rows())[LOOP][:3] == (None, "published", None)


async def test_two_saved_copies_become_one(database) -> None:
    jobright, simplify = _loop()
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(jobright), to_listing(simplify)], close_missing=False)
    await _save(jobright.apply_url)
    await _save(LOOP)
    await refresh_lists(get_engine(), read=_reader(jobright, simplify))
    assert await _open() == [LOOP]


async def test_a_saved_jobright_job_two_postings_fit_keeps_its_link(database) -> None:
    jobright, simplify = _loop()
    await refresh_lists(get_engine(), read=_reader(jobright))
    await _save(jobright.apply_url)
    other = replace(simplify, apply_url=LOOP[:-4] + "0000")
    await refresh_lists(get_engine(), read=_reader(jobright, simplify, other))
    assert await _open() == sorted([LOOP, other.apply_url, jobright.apply_url])


async def test_a_name_pair_for_boards_does_not_part_the_lists(database) -> None:
    await refresh_lists(get_engine(), read=_reader(
        replace(_jobright(JR + "aaa", "Data Intern", "JLL"), locations=("Austin, TX, United States",),
                company_domain="jll.com", student=True),
        _simplify("https://jll.wd1.myworkdayjobs.com/x/job/Austin/Data-Intern_R12345", "Data Intern", "JLL"),
    ))
    assert len(await _open()) == 1


async def test_the_saved_copy_is_the_one_that_gets_the_employers_link(database) -> None:
    urls = [JR + number for number in ("aaa", "bbb")]
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(_jobright(url)) for url in urls], close_missing=False)
    await _save(urls[1])
    saved = (await _ids())[urls[1]]
    await refresh_lists(get_engine(), read=_reader(*map(_jobright, urls)), seen=_seen(_on_board(700001)))
    assert await _open() == [f"{GH}700001"]
    assert (await _ids())[f"{GH}700001"] == saved


async def test_copies_already_stored_apart_close_as_replaced(database) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(_jobright(JR + x)) for x in ("aaa", "bbb")], close_missing=False)
    await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa"), _jobright(JR + "bbb")))
    assert sorted(row[1:3] for row in (await _rows()).values()) == [
        ("closed", "replaced"), ("published", None)]


@pytest.mark.parametrize(("listed", "on_board", "direct"), [
    (3, 4, 1),
    (3, 3, 1),
    (20, 25, 0),
    (20, 3, 0),
    (9, 3, 0),
    (3, None, 0),
])
async def test_a_board_read_only_through_the_window(database, listed, on_board, direct) -> None:
    def days_ago(days):
        return days and (dt.datetime.now(dt.UTC) - dt.timedelta(days=days)).isoformat()

    job = replace(_jobright(JR + "aaa"), posted_at=days_ago(listed))
    seen = {"globex": BoardPostings([_on_board(700001, posted_at=days_ago(on_board))], windowed=True)}
    assert (await refresh_lists(get_engine(), read=_reader(job), seen=seen))["direct"] == direct


async def test_a_posting_put_up_after_jobright_had_the_job_is_another_one(database) -> None:
    summary = await refresh_lists(get_engine(), read=_reader(_jobright(JR + "aaa")),
                                  seen=_seen(_on_board(700001, posted_at="2026-12-14T00:00:00+00:00")))
    assert summary["direct"] == 0


@pytest.mark.parametrize(("listed", "on_board", "direct"), [
    ("Krakow, MA, PL, 30-701", "Plano, TX", 0),
    ("Plano, TX, United States", "Marymount Hospital", 0),
    ("Plano, TX, United States", None, 0),
    ("Remote", "Remote", 1),
    ("Remote", "Remote - United States", 1),
])
async def test_an_employers_link_needs_a_place_read_on_both_sides(database, listed, on_board, direct) -> None:
    job = replace(_jobright(JR + "aaa"), locations=(listed,))
    summary = await refresh_lists(get_engine(), read=_reader(job), seen=_seen(_on_board(700001, location=on_board)))
    assert summary["direct"] == direct


async def test_two_numbers_on_one_site_are_two_jobs(database) -> None:
    url = "https://job-boards.greenhouse.io/twosixtechnologies/jobs/"
    await _board(url + "6288562004", title="Summer Research Intern", company="Two Six Technologies")
    listed = _simplify(url + "6236149004", title="Research Intern", company="Two Six Technologies")
    for _ in range(2):
        await refresh_lists(get_engine(), read=_reader(listed))
        assert len(await _open()) == 2


async def test_a_linked_internship_with_a_silent_title_is_not_added_again(database) -> None:
    job = replace(_jobright(JR + "aaa"), student=True)
    await refresh_lists(get_engine(), read=_reader(job), seen=_seen(_on_board(700001, "Software Engineer Intern")))
    assert (await _facts(f"{GH}700001")).title == "Software Engineer Intern"
    async with get_engine().begin() as conn:
        await conn.execute(text("UPDATE job_postings SET experience_level = 'new_grad', job_type = 'full_time'"))
    await refresh_lists(get_engine(), read=_reader(job))
    assert await _open() == [f"{GH}700001"]


async def test_a_company_jobright_names_a_little_differently(database) -> None:
    job = replace(_jobright(JR + "aaa", company="Palantir Technologies"), company_domain="palantir.com")
    summary = await refresh_lists(get_engine(), read=_reader(job), seen=_seen(_on_board(700001), company="palantir"))
    assert summary["direct"] == 1
    assert (await refresh_lists(get_engine(), read=_reader(job)))["duplicates"] == 1


async def test_a_stored_date_is_corrected_the_next_round(database) -> None:
    job = _jobright(JR + "aaa")
    await refresh_lists(get_engine(), read=_reader(job))
    await refresh_lists(get_engine(), read=_reader(replace(job, posted_at="2026-08-02T00:00:00+00:00")))
    assert (await _facts(job.apply_url)).posted == "2026-08-02"


def test_only_a_new_job_from_before_the_window_is_left_out() -> None:
    since = dt.datetime(2026, 12, 10, tzinfo=dt.UTC)
    old = replace(_jobright(JR + "aaa"), posted_at="2026-12-09T23:00:00+00:00")
    stored = replace(old, apply_url=JR + "bbb")
    fresh = replace(old, apply_url=JR + "ccc", posted_at="2026-12-10T00:00:00+00:00")
    undated = replace(old, apply_url=JR + "ddd", posted_at=None)
    kept = {job.apply_url: job for job in (old, stored, fresh, undated)}

    assert set(without_old(kept, {stored.apply_url}, since)) == {JR + "bbb", JR + "ccc", JR + "ddd"}
    assert without_old(kept, set(), None) == kept


def _intern(number: int, days_old: int = 1) -> Listed:
    day = dt.datetime.now(dt.UTC) - dt.timedelta(days=days_old)
    return replace(_jobright(f"{JR}{number}", title=f"Intern {number}"), student=True, level=None,
                   posted_at=day.isoformat())


async def test_an_internship_pushed_off_jobrights_short_list_stays_open(database) -> None:
    interns = [_intern(1), _intern(2, 13), _intern(3, 130)]
    await refresh_lists(get_engine(), read=_reader(*interns, _jobright(JR + "9")))
    await refresh_lists(get_engine(), read=_reader(_intern(4)))
    rows = await _rows()
    assert [rows[f"{JR}{n}"][1] for n in (1, 2, 3, 4, 9)] == ["published", "published", "closed", "published", "closed"]


async def test_an_internship_closed_by_mistake_opens_again(database) -> None:
    await refresh_lists(get_engine(), read=_reader(_intern(1)))
    async with get_engine().begin() as conn:
        await conn.execute(text("UPDATE job_postings SET status = 'closed', closed_reason = 'gone_from_board'"))
    await refresh_lists(get_engine(), read=_reader(_intern(1)))
    assert (await _rows())[f"{JR}1"][1] == "published"


async def test_the_first_round_reads_two_weeks_back_then_only_the_gap(database, monkeypatch) -> None:
    now = dt.datetime.now(dt.UTC)
    assert now - await history_since(get_engine()) > dt.timedelta(days=12)
    monkeypatch.setattr("app.scraper.lists.ONE_READ", 1)
    await refresh_lists(get_engine(), read=_reader(_intern(1), _intern(2)))
    assert dt.timedelta(hours=5) < now - await history_since(get_engine()) < dt.timedelta(hours=7)


async def test_only_new_listings_leave_stored_jobs_alone(database) -> None:
    old, new = "https://acme.com/jobs/44444", "https://acme.com/jobs/55555"
    await refresh_lists(get_engine(), read=_reader(_simplify(old)))
    summary = await refresh_lists(get_engine(), only_new=True, read=_reader(
        _simplify(old, title="Renamed Engineer Intern"), _simplify(new, title="Data Intern")))
    assert summary["kept"] == 2 and summary["closed"] == 0
    async with get_engine().connect() as conn:
        titles = dict((await conn.execute(text("SELECT apply_url, title FROM job_postings"))).tuples().all())
    assert titles == {old: "Software Engineer Intern", new: "Data Intern"}
