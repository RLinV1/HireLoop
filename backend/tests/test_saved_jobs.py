"""
Saved jobs (KAN-261): the Save button's routes against real Postgres, and
how a saved job meets the Applied button and auto apply's queue. A saved job
is a job_applications row with no application yet, so both move it on and
neither ever moves a later stage back to saved.
"""

import uuid

import httpx
import pytest
from sqlalchemy import text

from app.deps import get_current_account, get_signed_in_applicant_id
from app.main import app
from app.queries.applications import bare_link, eightfold_job, workday_job
from app.schemas.auth import AccountType, AuthenticatedAccount

pytestmark = pytest.mark.anyio

GREENHOUSE = "https://job-boards.greenhouse.io/acme/jobs/1"


async def _seed_applicant(database, applicant_id: uuid.UUID) -> None:
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await session.execute(
            text(
                "INSERT INTO applicant_profiles (id, email, full_name)"
                " VALUES (:id, 'sam@example.com', 'Sam Seeker')"
            ),
            {"id": applicant_id},
        )
        await session.commit()


async def _seed_posting(database, status: str = "published") -> str:
    async with database() as session:
        posting = await session.scalar(
            text(
                # A listing reads experience_level, so the seed names one.
                "INSERT INTO job_postings"
                " (id, title, status, company_name, apply_url, experience_level) VALUES"
                " (gen_random_uuid(), 'Intern', :status, 'Acme', :url, 'student') RETURNING id"
            ),
            {"status": status, "url": f"{GREENHOUSE}?{uuid.uuid4().hex}"},
        )
        await session.commit()
    return str(posting)


async def _row(database, applicant_id: uuid.UUID, job_id: str):
    async with database() as session:
        return (
            await session.execute(
                text(
                    "SELECT stage, applied_at FROM job_applications"
                    " WHERE applicant_id = :a AND job_id = :j"
                ),
                {"a": applicant_id, "j": job_id},
            )
        ).first()


@pytest.fixture
async def student(database):
    applicant_id = uuid.uuid4()
    await _seed_applicant(database, applicant_id)
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id,
        email="sam@example.com",
        full_name="Sam Seeker",
        account_type=AccountType.APPLICANT,
        onboarding_completed=True,
    )
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client, applicant_id
    app.dependency_overrides.pop(get_current_account, None)


async def test_save_keeps_the_job_undated_and_a_second_save_changes_nothing(student, database):
    client, me = student
    job = await _seed_posting(database)

    for _ in range(2):
        res = await client.post(f"/jobs/{job}/saved")
        assert res.status_code == 200
        assert res.json() == {"stage": "saved"}

    stage, applied_at = await _row(database, me, job)
    assert (stage, applied_at) == ("saved", None)


async def test_a_saved_job_leaves_the_feed_and_unsave_brings_it_back(student, database):
    # A saved job lives on the Tracker (KAN-217). The feed reads
    # its viewer through its own dependency (backend/CLAUDE.md, Tests).
    client, me = student
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: me
    try:
        job, other = await _seed_posting(database), await _seed_posting(database)
        await client.post(f"/jobs/{job}/saved")

        listed = [listing["id"] for listing in (await client.get("/jobs")).json()]
        assert job not in listed and other in listed

        await client.delete(f"/jobs/{job}/saved")
        assert job in [listing["id"] for listing in (await client.get("/jobs")).json()]
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)


async def test_a_queued_job_stays_on_the_feed(student, database):
    # Auto apply's stages stay: the job is still the student's to see there.
    client, me = student
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: me
    try:
        job = await _seed_posting(database)
        await client.post(f"/applicants/{me}/applications", json={"job_id": job})

        assert job in [listing["id"] for listing in (await client.get("/jobs")).json()]
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)


async def test_saving_a_closed_job_is_404(student, database):
    client, me = student
    job = await _seed_posting(database, status="closed")

    assert (await client.post(f"/jobs/{job}/saved")).status_code == 404
    assert await _row(database, me, job) is None


async def test_unsave_deletes_the_row_and_is_204_when_never_saved(student, database):
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    assert (await client.delete(f"/jobs/{job}/saved")).status_code == 204
    assert await _row(database, me, job) is None
    assert (await client.delete(f"/jobs/{job}/saved")).status_code == 204


async def test_applied_turns_a_saved_job_applied_and_save_never_moves_it_back(student, database):
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    res = await client.post(f"/jobs/{job}/applied")
    assert res.status_code == 200
    assert res.json()["applied_at"] is not None

    # Saving or unsaving an applied job leaves it applied.
    assert (await client.post(f"/jobs/{job}/saved")).json() == {"stage": "applied"}
    assert (await client.delete(f"/jobs/{job}/saved")).status_code == 409
    stage, applied_at = await _row(database, me, job)
    assert stage == "applied" and applied_at is not None


async def test_auto_apply_queues_a_saved_job_and_lists_it_once(student, database):
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    res = await client.post(f"/applicants/{me}/applications", json={"job_id": job})
    assert res.status_code == 200
    assert res.json()["stage"] == "queued"
    assert (await _row(database, me, job))[0] == "queued"

    listed = (await client.get(f"/applicants/{me}/applications?stage=queued")).json()
    assert [a["job"]["id"] for a in listed] == [job]
    # Saving a queued job keeps it queued.
    assert (await client.post(f"/jobs/{job}/saved")).json() == {"stage": "queued"}


async def test_the_board_reads_saved_and_applied_jobs(student, database):
    client, me = student
    saved, applied, queued = [await _seed_posting(database) for _ in range(3)]
    await client.post(f"/jobs/{saved}/saved")
    await client.post(f"/jobs/{applied}/applied")
    await client.post(f"/applicants/{me}/applications", json={"job_id": queued})

    res = await client.get(f"/applicants/{me}/applications?stage=saved&stage=applied")
    assert res.status_code == 200
    stages = {a["job"]["id"]: a["stage"] for a in res.json()}
    assert stages == {saved: "saved", applied: "applied"}


async def test_save_is_for_applicants_only(database):
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=uuid.uuid4(),
        email="hr@example.com",
        full_name="Hal Recruiter",
        account_type=AccountType.COMPANY,
        onboarding_completed=True,
    )
    try:
        job = await _seed_posting(database)
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            assert (await client.post(f"/jobs/{job}/saved")).status_code == 403
            assert (await client.delete(f"/jobs/{job}/saved")).status_code == 403
    finally:
        app.dependency_overrides.pop(get_current_account, None)


async def test_save_by_link_saves_the_listed_job_whose_apply_link_the_page_is(student, database):
    # The toolbar popup's Save to HireLoop on a site HireLoop can't fill (KAN-401): the page's link, not a job id.
    client, me = student
    link = f"https://careers.example.com/jobs/{uuid.uuid4().hex}"
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": f"{link}?source=feed"},
        )
        await session.commit()

    res = await client.post("/jobs/saved-by-link", json={"url": f"{link}/#apply"})
    assert res.status_code == 200
    assert res.json() == {"job_id": str(job), "stage": "saved"}
    assert (await _row(database, me, str(job)))[0] == "saved"

    res = await client.post("/jobs/saved-by-link", json={"url": "https://careers.example.com/jobs/unknown"})
    assert res.status_code == 404
    assert res.json()["detail"] == "HireLoop doesn't list this job yet."


async def test_listed_by_link_names_the_job_and_stage_and_saves_nothing(student, database):
    # The panel's Track on HireLoop asks before it offers (KAN-424): the job the page is, and the student's stage.
    client, me = student
    link = f"https://careers.example.com/jobs/{uuid.uuid4().hex}"
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": link},
        )
        await session.commit()

    res = await client.post("/jobs/listed-by-link", json={"url": link})
    assert res.status_code == 200
    assert res.json() == {"job_id": str(job), "stage": None}
    assert await _row(database, me, str(job)) is None

    assert (await client.post(f"/jobs/{job}/saved")).status_code == 200
    res = await client.post("/jobs/listed-by-link", json={"url": f"{link}?utm_source=x"})
    assert res.json() == {"job_id": str(job), "stage": "saved"}

    res = await client.post("/jobs/listed-by-link", json={"url": "https://careers.example.com/jobs/unknown"})
    assert res.status_code == 404


async def test_the_form_a_job_list_names_is_the_listed_job(student, database):
    client, _ = student
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, form_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', 'https://careers.acme.com/jobs/7?icims=1',"
                " 'https://careers-acme.icims.com/jobs/7/login', 'student') RETURNING id"
            )
        )
        await session.commit()

    for page in ("login?mobile=false&width=1140", "intern/candidate"):
        res = await client.post("/jobs/listed-by-link", json={"url": f"https://careers-acme.icims.com/jobs/7/{page}"})
        assert (res.status_code, res.json()["job_id"]) == (200, str(job)), page
    res = await client.post("/jobs/listed-by-link", json={"url": "https://careers-acme.icims.com/jobs/8/login"})
    assert res.status_code == 404


async def test_a_bare_link_two_listed_jobs_share_names_neither(student, database):
    # Two postings told apart only by their query (?gh_jid=...): a page with another query is neither, never the first.
    client, _ = student
    base = f"https://careers.example.com/{uuid.uuid4().hex}/job"
    async with database() as session:
        for n in (1, 2):
            await session.execute(
                text(
                    "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                    " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student')"
                ),
                {"url": f"{base}?gh_jid={n}"},
            )
        await session.commit()

    assert (await client.post("/jobs/listed-by-link", json={"url": f"{base}?gh_jid=3"})).status_code == 404
    assert (await client.post("/jobs/saved-by-link", json={"url": f"{base}?gh_jid=3&utm_source=li"})).status_code == 404
    # Its own link still finds each.
    assert (await client.post("/jobs/listed-by-link", json={"url": f"{base}?gh_jid=2"})).status_code == 200


@pytest.mark.parametrize(("listed", "page"), [
    ("https://jobs.ashbyhq.com/acme/{id}/application", "https://jobs.ashbyhq.com/acme/{id}"),
    ("https://jobs.ashbyhq.com/acme/{id}", "https://jobs.ashbyhq.com/acme/{id}/application?utm_source=x"),
    ("https://jobs.lever.co/acme/{id}", "https://jobs.lever.co/acme/{id}/apply"),
    ("https://jobs.eu.lever.co/acme/{id}/apply", "https://jobs.eu.lever.co/acme/{id}"),
])
async def test_an_ashby_or_lever_form_is_the_job_it_belongs_to(student, database, listed, page):
    client, _ = student
    job_id = uuid.uuid4().hex
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": listed.format(id=job_id)},
        )
        await session.commit()

    res = await client.post("/jobs/listed-by-link", json={"url": page.format(id=job_id)})
    assert res.status_code == 200
    assert res.json()["job_id"] == str(job)


def test_bare_link_drops_only_a_hiring_systems_own_form_page():
    assert bare_link("https://jobs.ashbyhq.com/acme/1/application") == "jobs.ashbyhq.com/acme/1"
    assert bare_link("https://jobs.lever.co/acme/1/apply/") == "jobs.lever.co/acme/1"
    assert bare_link("https://careers.example.com/jobs/1/apply") == "careers.example.com/jobs/1/apply"


@pytest.mark.parametrize(("url", "job"), [
    ("https://acme.eightfold.ai/careers/job/996478597866", "acme.eightfold.ai/996478597866"),
    ("https://acme.eightfold.ai/careers/job/996478597866-intern-austin?domain=acme.com", "acme.eightfold.ai/996478597866"),
    ("https://acme.eightfold.ai/careers/apply?pid=996478597866", "acme.eightfold.ai/996478597866"),
    ("https://ACME.eightfold.ai/careers?domain=acme.com&pid=996478597866#top", "acme.eightfold.ai/996478597866"),
    ("https://acme.eightfold.ai/careers/job?domain=acme.com&pid=996478597866", "acme.eightfold.ai/996478597866"),
    ("https://explore.jobs.netflix.net/careers/apply?pid=790298014583", "explore.jobs.netflix.net/790298014583"),
    ("http://www.acme.eightfold.ai/careers/job/996478597866/?src=apply", "acme.eightfold.ai/996478597866"),
    ("https://other.eightfold.ai/careers/apply?pid=996478597866", "other.eightfold.ai/996478597866"),
    ("https://acme.eightfold.ai/careers", None),
    ("https://acme.eightfold.ai/careers/apply?pid=abc", None),
    ("https://acme.eightfold.ai/events?pid=12", None),
    ("https://noteightfold.ai/careers/apply?pid=996478597866", None),
    ("https://eightfold.ai.example.com/careers/apply?pid=996478597866", None),
    ("https://jobs.netflix.net/careers/apply?pid=790298014583", None),
    ("https://[bad", None),
    (None, None),
])
def test_an_eightfold_link_names_its_host_and_job(url, job):
    assert eightfold_job(url) == job


@pytest.mark.parametrize(("listed", "page"), [
    ("https://{t}.eightfold.ai/careers/job/{id}?domain=acme.com", "https://{t}.eightfold.ai/careers/apply?pid={id}"),
    ("https://{t}.eightfold.ai/careers/job/{id}", "https://{t}.eightfold.ai/careers?pid={id}&domain=acme.com"),
    ("https://{t}.eightfold.ai/careers/apply?pid={id}", "https://{t}.eightfold.ai/careers/job/{id}"),
])
async def test_an_eightfold_form_is_the_job_it_belongs_to(student, database, listed, page):
    client, _ = student
    tenant, job_id = f"t{uuid.uuid4().hex}", uuid.uuid4().int % 10**12
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": listed.format(t=tenant, id=job_id)},
        )
        await session.commit()

    res = await client.post("/jobs/listed-by-link", json={"url": page.format(t=tenant, id=job_id)})
    assert (res.status_code, res.json().get("job_id")) == (200, str(job))
    for other in (page.format(t=tenant, id=job_id + 1), page.format(t=f"{tenant}x", id=job_id)):
        assert (await client.post("/jobs/listed-by-link", json={"url": other})).status_code == 404


@pytest.mark.parametrize(("url", "job"), [
    ("https://acme.wd5.myworkdayjobs.com/campus/job/Buffalo-NY/XMLNAME-2027-Program_R92036", "acme.wd5.myworkdayjobs.com/campus/R92036"),
    ("https://acme.wd5.myworkdayjobs.com/en-US/Campus/job/Buffalo-NY/XMLNAME-2027-Program_R92036?source=x#top", "acme.wd5.myworkdayjobs.com/campus/R92036"),
    ("https://acme.wd5.myworkdayjobs.com/Campus/job/Buffalo-NY/XMLNAME-2027-Program_R92036/apply", "acme.wd5.myworkdayjobs.com/campus/R92036"),
    ("https://ACME.wd5.myworkdayjobs.com/en-US/campus/job/Program_R92036/apply/applyManually/", "acme.wd5.myworkdayjobs.com/campus/R92036"),
    ("https://acme.wd5.myworkdayjobs.com/fr/campus/details/Program_R92036", "acme.wd5.myworkdayjobs.com/campus/R92036"),
    ("https://acme.wd5.myworkdayjobs.com/campus/job/NY/Program_R92036-1", "acme.wd5.myworkdayjobs.com/campus/R92036-1"),
    ("https://acme.wd5.myworkdayjobs.com/other/job/NY/Program_R92036", "acme.wd5.myworkdayjobs.com/other/R92036"),
    ("https://wd5.myworkdaysite.com/en-US/recruiting/acme/campus/job/NY/Program_R92036", "wd5.myworkdaysite.com/recruiting/acme/campus/R92036"),
    ("https://acme.wd5.myworkdayjobs.com/en-US/campus", None),
    ("https://acme.wd5.myworkdayjobs.com/campus/job/NY/Program", None),
    ("https://acme.wd5.myworkdayjobs.com/campus/login", None),
    ("https://myworkdayjobs.com.example.com/campus/job/NY/Program_R92036", None),
    ("https://notmyworkdayjobs.com/campus/job/NY/Program_R92036", None),
    ("https://[bad", None),
    (None, None),
])
def test_a_workday_link_names_its_site_and_job(url, job):
    assert workday_job(url) == job


@pytest.mark.parametrize("page", [
    "https://{t}.wd5.myworkdayjobs.com/en-US/Campus/job/Buffalo-NY/2027-Program_R92036",
    "https://{t}.wd5.myworkdayjobs.com/Campus/job/Buffalo-NY/2027-Program_R92036/apply/applyManually?source=x",
])
async def test_the_panel_knows_a_listed_workday_job_in_any_link_form(student, database, page):
    client, _ = student
    tenant = f"t{uuid.uuid4().hex}"
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": f"https://{tenant}.wd5.myworkdayjobs.com/campus/job/Buffalo-NY/2027-Program_R92036"},
        )
        await session.commit()

    url = page.format(t=tenant)
    listed = await client.post("/jobs/listed-by-link", json={"url": url})
    assert (listed.status_code, listed.json().get("job_id")) == (200, str(job))
    panel = await client.get("/autofill/resumes", params={"page_url": url})
    assert (panel.status_code, panel.json()["job_posting_id"]) == (200, str(job))
    other = await client.get("/autofill/resumes", params={"page_url": url.replace("R92036", "R92037")})
    assert other.json()["job_posting_id"] is None


@pytest.mark.parametrize("page", [
    "http://careers.example.com/jobs/{id}",
    "https://www.careers.example.com/jobs/{id}/",
    "HTTPS://Careers.Example.com/Jobs/{ID}?utm_source=li#apply",
])
async def test_a_link_finds_the_listed_job_whatever_its_scheme_www_or_case(student, database, page):
    # KAN-542: the link a student kept differs from the feed's in its scheme, www. or case.
    client, _ = student
    posting = uuid.uuid4().hex
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": f"https://careers.example.com/jobs/{posting}?source=feed"},
        )
        await session.commit()

    url = page.format(id=posting, ID=posting.upper())
    res = await client.post("/jobs/listed-by-link", json={"url": url})
    assert res.status_code == 200
    assert res.json()["job_id"] == str(job)


FIGMA = "https://boards.greenhouse.io/figma/jobs/6143238004?gh_jid=6143238004"


@pytest.mark.parametrize("page", [
    # Where HireLoop's link redirects: Greenhouse's other host.
    "https://job-boards.greenhouse.io/figma/jobs/6143238004?gh_jid=6143238004",
    "https://job-boards.greenhouse.io/figma/jobs/6143238004",
    "https://job-boards.greenhouse.io/figma/jobs/6143238004/",
    # The embedded form a company's own page shows.
    "https://boards.greenhouse.io/embed/job_app?for=figma&token=6143238004",
    "https://job-boards.greenhouse.io/embed/job_app?for=figma&token=6143238004",
    # A company careers page that names the posting by ?gh_jid=.
    "https://www.figma.com/careers/job/?gh_jid=6143238004",
])
async def test_any_greenhouse_link_to_the_same_job_finds_the_listed_job(student, database, page):
    # Figma's intern form (KAN-526): HireLoop keeps boards.greenhouse.io, the student's tab is job-boards.
    client, _ = student
    async with database() as session:
        job = await session.scalar(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Software Engineer Intern', 'published', 'Figma', :url, 'student')"
                " RETURNING id"
            ),
            {"url": FIGMA},
        )
        await session.commit()

    res = await client.post("/jobs/listed-by-link", json={"url": page})
    assert res.status_code == 200
    assert res.json()["job_id"] == str(job)


async def test_another_greenhouse_job_on_the_same_board_is_not_the_listed_job(student, database):
    client, _ = student
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                " VALUES (gen_random_uuid(), 'Software Engineer Intern', 'published', 'Figma', :url, 'student')"
            ),
            {"url": FIGMA},
        )
        await session.commit()

    for page in (
        "https://job-boards.greenhouse.io/figma/jobs/6143238005",
        "https://boards.greenhouse.io/embed/job_app?for=figma&token=614323800",
        "https://www.figma.com/careers/job/?gh_jid=61432380041",
    ):
        assert (await client.post("/jobs/listed-by-link", json={"url": page})).status_code == 404
