import datetime as dt
import uuid

import httpx
import pytest
from sqlalchemy import text
from workit_scraper.lists import Listed, ListRead

from app.config import get_settings
from app.db import get_engine
from app.deps import get_current_account
from app.main import app
from app.queries.applications import job_with_link, listed_job_by_link
from app.queries.autofill import posting_for_page
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.scraper.lists import refresh_lists, to_listing
from app.scripts.import_jobs import import_feed

pytestmark = pytest.mark.anyio

KEPT = "https://boards.greenhouse.io/nyc/jobs/4000001"
COPY = "https://jobs.smartrecruiters.com/oneclick-ui/company/CityofNewYork/publication/744000000000001"
OTHER = "https://example.com/jobs/778899"
THIRD = "https://example.com/jobs/990011"
CITY = Listed(
    source="simplify", title="Computer Associate (Software), Level 2", company="City of New York", apply_url=KEPT,
    student=False, locations=("New York, NY",), posted_at="2026-12-30T00:00:00+00:00", level="new_grad")
GOV = Listed(
    source="simplify", title="Data Steward", company="NYC Gov", apply_url=OTHER, student=False,
    locations=("Boston, MA",), posted_at="2026-12-30T00:00:00+00:00", level="new_grad")


@pytest.fixture(autouse=True)
def _any_age(monkeypatch):
    monkeypatch.setattr("app.scraper.lists.window_opens", lambda: None)
    monkeypatch.setattr(get_settings(), "hireloop_admins", "")


async def _run(statement: str, **values):
    async with get_engine().begin() as conn:
        result = await conn.execute(text(statement), values)
        return [tuple(row) for row in result.all()] if result.returns_rows else []


async def _store(*jobs: Listed) -> None:
    async with get_engine().begin() as conn:
        await import_feed(conn, [to_listing(job) for job in jobs], close_missing=False)


async def _add_by_hand(url: str) -> None:
    await _run("INSERT INTO job_postings (apply_url, company_name, title, status, added_by_student)"
               " VALUES (:url, 'Oneclick Ui', 'Computer Associate (Software), Level 2', 'published', true)", url=url)


async def _person(*, admin: bool = False) -> uuid.UUID:
    person = uuid.uuid4()
    await _run("INSERT INTO auth.users (id) VALUES (:id)", id=person)
    await _run("INSERT INTO applicant_profiles (id, email, full_name, is_admin)"
               " VALUES (:id, :email, 'Sam Seeker', :admin)", id=person, email=f"{person}@example.com", admin=admin)
    return person


async def _track(person: uuid.UUID, url: str, stage: str = "in_progress", company: str | None = None,
                 notes: str | None = None) -> None:
    await _run("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at, company_name, notes)"
               " SELECT :a, id, CAST(:stage AS application_stage), CAST(:at AS timestamptz), :company, :notes"
               " FROM job_postings WHERE apply_url = :url",
               a=person, url=url, stage=stage, company=company, notes=notes,
               at=dt.datetime(2026, 12, 30, tzinfo=dt.UTC) if stage in ("applied", "interviewing") else None)


async def _tracked(person: uuid.UUID) -> list[tuple]:
    return await _run(
        "SELECT p.apply_url, a.stage::text, a.notes FROM job_applications a JOIN job_postings p ON p.id = a.job_id"
        " WHERE a.applicant_id = :a ORDER BY p.apply_url", a=person)


async def _answer(person: uuid.UUID, url: str, words: str) -> None:
    await _run("INSERT INTO sent_applications (applicant_id, job_id, answers)"
               " SELECT :a, id, jsonb_build_array(jsonb_build_array('Name', CAST(:words AS text)))"
               " FROM job_postings WHERE apply_url = :url", a=person, url=url, words=words)


async def _answers(person: uuid.UUID) -> list[tuple]:
    return await _run("SELECT p.apply_url, s.answers->0->>1 FROM sent_applications s"
                      " JOIN job_postings p ON p.id = s.job_id WHERE s.applicant_id = :a ORDER BY 1", a=person)


async def _event(person: uuid.UUID, url: str, title: str) -> None:
    await _run("INSERT INTO application_events (applicant_id, job_id, kind, status, source, title, on_day)"
               " SELECT :a, id, (enum_range(NULL::application_event_kind))[1],"
               " (enum_range(NULL::application_event_status))[1], (enum_range(NULL::application_event_source))[1],"
               " :title, '2027-01-05' FROM job_postings WHERE apply_url = :url", a=person, url=url, title=title)


async def _events(person: uuid.UUID) -> list[tuple]:
    return await _run("SELECT e.title, p.apply_url FROM application_events e JOIN job_postings p ON p.id = e.job_id"
                      " WHERE e.applicant_id = :a ORDER BY 1", a=person)


async def _id(url: str) -> uuid.UUID:
    return (await _run("SELECT id FROM job_postings WHERE apply_url = :url", url=url))[0][0]


async def _open() -> list[str]:
    return sorted(row[0] for row in await _run("SELECT apply_url FROM job_postings WHERE status = 'published'"))


@pytest.fixture
def sign_in():
    def as_(person: uuid.UUID, *, admin: bool = True) -> None:
        app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
            id=person, email="sam@example.com", full_name="Sam Seeker", account_type=AccountType.APPLICANT,
            onboarding_completed=True, company_id=None, is_admin=admin)

    yield as_
    app.dependency_overrides.pop(get_current_account, None)


async def _call(method: str, path: str, **kwargs) -> httpx.Response:
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        return await client.request(method, path, **kwargs)


async def _merge(keep: str, *drop: str, report: str | None = None) -> httpx.Response:
    return await _call("POST", "/admin/duplicates/merge", json={
        "keep": str(await _id(keep)), "drop": [str(await _id(url)) for url in drop], "report_id": report})


async def _report(url: str, *others: str, note: str = "") -> httpx.Response:
    return await _call("POST", f"/jobs/{await _id(url)}/duplicates", json={
        "job_ids": [str(await _id(other)) for other in others], "note": note})


async def _restore(dropped: str) -> httpx.Response:
    [(merge,)] = await _run("SELECT m.id FROM job_merges m JOIN job_postings p ON p.id = m.dropped_id"
                            " WHERE p.apply_url = :url", url=dropped)
    return await _call("POST", f"/admin/duplicates/merges/{merge}/restore")


async def test_the_picked_job_keeps_everyones_application(database, sign_in) -> None:
    await _store(CITY, GOV)
    admin, someone = await _person(), await _person()
    await _track(admin, KEPT)
    await _track(admin, OTHER)
    await _track(someone, OTHER, "applied")
    sign_in(admin)
    answer = await _merge(KEPT, OTHER)
    assert (answer.status_code, answer.json()) == (200, {"moved": 2})
    assert await _tracked(admin) == [(KEPT, "in_progress", None)]
    assert await _tracked(someone) == [(KEPT, "applied", None)]
    assert await _open() == [KEPT]


async def test_a_scrape_never_brings_the_deleted_copy_back(database, sign_in) -> None:
    await _store(CITY, GOV)
    sign_in(await _person())
    assert (await _merge(KEPT, OTHER)).status_code == 200
    await _store(GOV)
    assert await _open() == [KEPT]
    await refresh_lists(get_engine(), read=lambda: ListRead(jobs=[CITY, GOV], complete={"simplify"}))
    assert await _open() == [KEPT]


async def test_the_deleted_link_leads_to_the_kept_job(database, sign_in) -> None:
    await _store(CITY)
    await _add_by_hand(COPY)
    admin = await _person()
    await _track(admin, KEPT, company="City of New York")
    await _track(admin, COPY, company="Oneclick Ui")
    sign_in(admin)
    assert (await _merge(KEPT, COPY)).status_code == 200
    kept = await _id(KEPT)
    async with database() as db:
        assert await listed_job_by_link(db, COPY) == kept
        assert (await posting_for_page(db, admin, COPY)).id == kept
    assert await _run("SELECT company_name FROM job_applications") == [("City of New York",)]
    await _run("UPDATE job_postings SET status = 'closed' WHERE apply_url = :url", url=KEPT)
    async with database() as db:
        assert await listed_job_by_link(db, COPY) is None
        assert await job_with_link(db, COPY) == (kept, False)


async def test_merges_in_a_row_lead_to_the_last_kept_job_and_restore_backwards(database, sign_in) -> None:
    await _store(CITY, GOV)
    await _add_by_hand(THIRD)
    sign_in(await _person())
    assert (await _merge(OTHER, THIRD)).status_code == 200
    assert (await _merge(KEPT, OTHER)).status_code == 200
    async with database() as db:
        assert await listed_job_by_link(db, THIRD) == await _id(KEPT)
    assert (await _restore(THIRD)).status_code == 409
    assert (await _restore(OTHER)).status_code == 204
    assert (await _restore(THIRD)).status_code == 204
    assert await _open() == sorted([KEPT, OTHER, THIRD])


FORM = "https://jobs.smartrecruiters.com/oneclick-ui/company/CityofNewYork/publication/8b1f6a52-0c1d-4c5e-9d0a-5b1f6a520c1d"


async def _fill(title: str = "Computer Associate - Software - Level 2") -> str:
    answer = await _call("POST", "/jobs/added-by-link", json={
        "url": FORM, "company": "Oneclick Ui", "title": title, "track_only": True, "started": True})
    assert answer.status_code == 200, answer.text
    return answer.json()["job_id"]


async def test_filling_a_listed_jobs_own_form_tracks_it_once(database, sign_in) -> None:
    await _store(CITY)
    person = await _person()
    await _track(person, KEPT)
    sign_in(person, admin=False)
    assert await _fill() == await _fill() == str(await _id(KEPT))
    assert await _tracked(person) == [(KEPT, "in_progress", None)]


async def test_a_form_joins_only_a_job_the_person_tracks_with_that_title(database, sign_in) -> None:
    await _store(CITY)
    person, other = await _person(), await _person()
    sign_in(person, admin=False)
    assert await _fill() == str(await _id(FORM))
    await _track(other, KEPT)
    sign_in(other, admin=False)
    await _run("UPDATE job_postings SET title = 'Computer Associate (Software), Level 3' WHERE apply_url = :url", url=FORM)
    assert await _fill() == str(await _id(FORM))


async def test_a_form_tracked_twice_before_is_joined_by_the_next_round(database, sign_in) -> None:
    await _store(CITY)
    await _add_by_hand(FORM)
    person = await _person()
    await _track(person, KEPT)
    await _track(person, FORM, company="Oneclick Ui")

    async def round_() -> None:
        await refresh_lists(get_engine(), read=lambda: ListRead(jobs=[CITY], complete={"simplify"}))

    await round_()
    assert len(await _tracked(person)) == 2
    await _run("UPDATE job_applications SET created_at = now() - interval '2 hours'")
    await round_()
    assert await _tracked(person) == [(KEPT, "in_progress", None)]
    sign_in(await _person())
    assert (await _restore(FORM)).status_code == 204
    await round_()
    assert len(await _tracked(person)) == 2


async def test_what_cannot_be_merged_changes_nothing(database, sign_in) -> None:
    await _store(CITY, GOV)
    await _add_by_hand(COPY)
    admin = await _person()
    await _track(admin, KEPT)
    sign_in(admin)
    assert (await _merge(KEPT, KEPT)).status_code == 409
    assert (await _merge(COPY, KEPT)).status_code == 409
    await _run("UPDATE job_postings SET status = 'closed' WHERE apply_url = :url", url=OTHER)
    assert (await _merge(OTHER, COPY, KEPT)).status_code == 409
    sign_in(admin, admin=False)
    assert (await _merge(KEPT, COPY)).status_code == 403
    assert (await _call("GET", "/admin/duplicates")).status_code == 403
    assert await _tracked(admin) == [(KEPT, "in_progress", None)]
    assert await _open() == sorted([KEPT, COPY])


async def test_a_job_someone_is_filling_now_waits(database, sign_in) -> None:
    await _store(CITY, GOV)
    someone = await _person()
    await _track(someone, OTHER)
    sign_in(await _person())
    assert (await _merge(KEPT, OTHER)).status_code == 409
    await _run("UPDATE job_applications SET created_at = now() - interval '2 hours'")
    await _answer(someone, OTHER, "Sam")
    assert (await _merge(KEPT, OTHER)).status_code == 409
    await _run("UPDATE sent_applications SET sent_at = now() - interval '2 hours'")
    assert (await _merge(KEPT, OTHER)).json() == {"moved": 1}
    assert await _tracked(someone) == [(KEPT, "in_progress", None)]


async def test_a_restore_puts_both_applications_back(database, sign_in) -> None:
    await _store(CITY, GOV)
    person = await _person()
    await _track(person, KEPT, notes="Kept note")
    await _track(person, OTHER, "interviewing", notes="Other note")
    for url, words in ((KEPT, "Sam K"), (OTHER, "Sam O")):
        await _answer(person, url, words)
        await _event(person, url, words)
    before = (await _tracked(person), await _answers(person), await _events(person))
    sign_in(await _person())
    assert (await _merge(KEPT, OTHER)).status_code == 200
    [(url, stage, notes)] = await _tracked(person)
    assert (url, stage) == (KEPT, "interviewing")
    assert set(notes.split("\n\n")) == {"Kept note", "Other note"}
    assert await _events(person) == [("Sam K", KEPT), ("Sam O", KEPT)]
    assert (await _restore(OTHER)).status_code == 204
    assert (await _tracked(person), await _answers(person), await _events(person)) == before
    assert await _open() == sorted([KEPT, OTHER])
    assert (await _restore(OTHER)).status_code == 409


async def test_a_restore_gives_each_application_its_own_resume(database, sign_in) -> None:
    await _store(CITY, GOV)
    person = await _person()
    await _track(person, KEPT, "applied")
    await _track(person, OTHER, "applied")
    [(resume,)] = await _run(
        "INSERT INTO sent_resumes (applicant_id, job_posting_id, storage_path, name)"
        " SELECT :a, id, :path, 'resume.pdf' FROM job_postings WHERE apply_url = :url RETURNING id",
        a=person, path=f"{person}/resume.pdf", url=OTHER)
    await _run("UPDATE job_applications SET sent_resume_id = :r"
               " WHERE job_id = (SELECT id FROM job_postings WHERE apply_url = :url)", r=resume, url=OTHER)
    named = ("SELECT p.apply_url, a.sent_resume_id FROM job_applications a"
             " JOIN job_postings p ON p.id = a.job_id ORDER BY 1")
    before = await _run(named)
    sign_in(await _person())
    assert (await _merge(KEPT, OTHER)).status_code == 200
    assert await _run(named) == [(KEPT, resume)]
    assert (await _restore(OTHER)).status_code == 204
    assert await _run(named) == before
    assert await _run("SELECT job_posting_id FROM sent_resumes") == [(await _id(OTHER),)]


async def test_a_restore_keeps_what_was_done_since(database, sign_in) -> None:
    await _store(CITY, GOV)
    only, both = await _person(), await _person()
    await _track(only, OTHER, "applied")
    await _track(both, KEPT, "applied")
    await _track(both, OTHER, "saved")
    sign_in(await _person())
    assert (await _merge(KEPT, OTHER)).status_code == 200
    await _run("UPDATE job_applications SET stage = 'offer', notes = 'New'")
    await _event(only, KEPT, "Final round")
    assert (await _restore(OTHER)).status_code == 204
    assert await _tracked(only) == [(OTHER, "offer", "New")]
    assert await _events(only) == [("Final round", OTHER)]
    assert await _tracked(both) == [(KEPT, "offer", "New"), (OTHER, "saved", None)]


async def test_the_jobs_offered_are_the_same_companys_or_what_was_searched(database, sign_in) -> None:
    await _store(CITY, GOV)
    await _add_by_hand(COPY)
    person = await _person()
    await _track(person, COPY, company="City of New York")
    sign_in(person, admin=False)

    async def offered(query: str = "") -> list[str]:
        answer = await _call("GET", f"/jobs/{await _id(KEPT)}/duplicates{query}")
        return [job["company"] for job in answer.json()]

    assert await offered() == ["City of New York"]
    assert await offered("?q=asociate%20software") == ["City of New York"]
    assert await offered("?q=steward,%20boston") == ["NYC Gov"]
    assert await offered(f"?q={OTHER}?utm_source=x") == ["NYC Gov"]
    assert await offered("?q=https://example.com/none") == []
    assert await offered("?q=associate%20city") == ["City of New York"]
    assert await offered("?q=steward") == ["NYC Gov"]
    sign_in(await _person(), admin=False)
    assert await offered("?q=associate") == []


async def test_a_job_is_reported_for_a_reason_with_a_note(database, sign_in) -> None:
    await _store(CITY, GOV)
    sign_in(await _person(), admin=False)
    path = f"/jobs/{await _id(KEPT)}/duplicates"
    others = [str(await _id(OTHER))]
    for wrong in ({"reason": "other"}, {"reason": "duplicate"}, {"reason": "scam", "job_ids": others}, {"reason": "x"}):
        assert (await _call("POST", path, json=wrong)).status_code == 422
    assert (await _call("POST", path, json={"reason": "closed", "note": "The page is gone"})).status_code == 204
    kept = {"reason": "duplicate", "job_ids": [str(await _id(KEPT))], "keep_id": str(await _id(KEPT))}
    away = kept | {"keep_id": str(uuid.uuid4())}
    path = f"/jobs/{await _id(OTHER)}/duplicates"
    assert (await _call("POST", path, json=away)).status_code == 409
    assert (await _call("POST", path, json=kept)).status_code == 204
    assert await _open() == sorted([KEPT, OTHER])

    sign_in(await _person())
    reports = {entry["reason"]: entry for entry in (await _call("GET", "/admin/duplicates")).json()["reports"]}
    assert reports["closed"]["note"] == "The page is gone"
    assert [job["apply_url"] for job in reports["closed"]["jobs"]] == [KEPT]
    assert reports["duplicate"]["keep_id"] == str(await _id(KEPT))


async def test_a_report_reaches_every_admin_once_and_is_settled_by_a_merge(database, sign_in) -> None:
    await _store(CITY, GOV)
    await _add_by_hand(COPY)
    reporter, admin = await _person(), await _person(admin=True)
    sign_in(reporter, admin=False)
    assert (await _report(KEPT, KEPT)).status_code == 409
    assert (await _report(KEPT, COPY)).status_code == 409
    assert (await _report(KEPT, OTHER, note="Same job, two sites")).status_code == 204
    assert (await _report(KEPT, OTHER)).status_code == 409
    assert (await _report(OTHER, KEPT)).status_code == 204
    assert await _run("SELECT applicant_id, type FROM notifications") == [(admin, "duplicate_report")]

    sign_in(admin)
    page = (await _call("GET", "/admin/duplicates")).json()
    assert page["counts"] == {"open": 2, "deleted": 0}
    [report] = [entry for entry in page["reports"] if entry["note"]]
    assert [job["apply_url"] for job in report["jobs"]] == [KEPT, OTHER]
    assert (await _merge(KEPT, COPY, report=report["id"])).status_code == 409
    assert (await _merge(KEPT, OTHER, report=report["id"])).status_code == 200
    assert (await _merge(KEPT, OTHER, report=report["id"])).status_code == 409
    [other] = [entry for entry in page["reports"] if not entry["note"]]
    assert (await _call("POST", f"/admin/duplicates/reports/{other['id']}/dismiss")).status_code == 204
    assert (await _call("POST", f"/admin/duplicates/reports/{other['id']}/dismiss")).status_code == 409

    page = (await _call("GET", "/admin/duplicates?show=deleted")).json()
    assert page["counts"] == {"open": 0, "deleted": 1}
    [merge] = page["merges"]
    assert (merge["kept"]["apply_url"], merge["dropped"]["apply_url"]) == (KEPT, OTHER)
