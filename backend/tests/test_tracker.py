"""
The Applications Tracker's own writes (KAN-413, docs/email_tracker.md):
the stage menu and Add Event against real Postgres. An event moves its
application forward and never back; the stage menu moves it anywhere from
applied on; and every stage past applied still counts as applied for the
Jobs page and the Applied button.
"""

import uuid

import httpx
import pytest
from sqlalchemy import text

from app.deps import get_current_account, get_signed_in_applicant_id
from app.main import app
from app.models.dto import application_event_kind as kind
from app.models.dto import application_stage as stage
from app.queries.tracker import advance
from app.schemas.auth import AccountType, AuthenticatedAccount

pytestmark = pytest.mark.anyio

GREENHOUSE = "https://job-boards.greenhouse.io/acme/jobs/1"
INTERVIEW = {"kind": "interview", "title": "Technical Interview", "at": "2026-11-04T19:00:00Z"}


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


async def _seed_posting(database) -> str:
    async with database() as session:
        posting = await session.scalar(
            text(
                "INSERT INTO job_postings"
                " (id, title, status, company_name, apply_url, experience_level) VALUES"
                " (gen_random_uuid(), 'Intern', 'published', 'Acme', :url, 'student') RETURNING id"
            ),
            {"url": f"{GREENHOUSE}?{uuid.uuid4().hex}"},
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
    # The feed (GET /jobs) finds its viewer from the token itself, not from
    # the account: without this it served the student as signed out and
    # left their applied jobs in.
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: applicant_id
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client, applicant_id
    app.dependency_overrides.pop(get_current_account, None)
    app.dependency_overrides.pop(get_signed_in_applicant_id, None)


async def _applied(client, database) -> str:
    job = await _seed_posting(database)
    assert (await client.post(f"/jobs/{job}/applied")).status_code == 200
    return job


# --- advance: pure, no database ---


def test_an_event_moves_its_application_forward_only():
    assert advance(stage.applied, kind.interview) == stage.interviewing
    assert advance(stage.saved, kind.offer) == stage.offer
    assert advance(stage.interviewing, kind.rejection) == stage.rejected
    # Never back, and nothing moves a rejected application but the menu
    assert advance(stage.offer, kind.interview) is None
    assert advance(stage.rejected, kind.offer) is None
    # An assessment or anything else leaves the stage alone
    assert advance(stage.applied, kind.assessment) is None
    assert advance(stage.applied, kind.other) is None


# --- Delete ---


async def test_delete_takes_an_application_off_the_tracker_with_its_events(student, database):
    client, me = student
    gone, kept = await _applied(client, database), await _applied(client, database)
    for job in (gone, kept):
        assert (await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)).status_code == 201

    assert (await client.delete(f"/applicants/{me}/applications/{gone}/record")).status_code == 204

    assert tuple(await _row(database, me, gone)) == ("skipped", None)
    assert (await _row(database, me, kept)).stage == "interviewing"
    events = (await client.get(f"/applicants/{me}/events")).json()
    assert [event["job_id"] for event in events] == [kept]
    assert (await client.delete(f"/applicants/{me}/applications/{gone}/record")).status_code == 404


async def test_many_rows_move_in_one_request_and_the_missing_are_named(student, database):
    client, me = student
    first, second, other = [await _applied(client, database) for _ in range(3)]
    missing = str(uuid.uuid4())
    changes = [
        {"job_id": first, "stage": "offer"},
        {"job_id": missing, "stage": "offer"},
        {"job_id": other, "stage": "needs_you"},
        {"job_id": second, "stage": "interviewing"},
    ]
    res = await client.put(f"/applicants/{me}/tracker/stages", json={"changes": changes})
    assert (res.status_code, res.json()) == (200, {"failed": [missing, other]})
    assert [(await _row(database, me, job)).stage for job in (first, second, other)] == [
        "offer", "interviewing", "applied",
    ]


async def test_many_rows_are_deleted_in_one_request(student, database):
    client, me = student
    gone, kept = await _applied(client, database), await _applied(client, database)
    body = {"job_ids": [gone, str(uuid.uuid4())]}
    assert (await client.post(f"/applicants/{me}/tracker/delete", json=body)).status_code == 204
    assert (await _row(database, me, gone)).stage == "skipped"
    assert (await _row(database, me, kept)).stage == "applied"


async def test_a_bulk_request_is_capped_and_only_for_the_applicants_own_rows(student, database):
    client, me = student
    job = await _applied(client, database)
    ids = [str(uuid.uuid4()) for _ in range(201)]
    assert (await client.post(f"/applicants/{me}/tracker/delete", json={"job_ids": ids})).status_code == 422
    stages = {"changes": [{"job_id": i, "stage": "offer"} for i in ids]}
    assert (await client.put(f"/applicants/{me}/tracker/stages", json=stages)).status_code == 422
    other = uuid.uuid4()
    assert (await client.post(f"/applicants/{other}/tracker/delete", json={"job_ids": [job]})).status_code in (403, 404)
    assert (await client.put(f"/applicants/{other}/tracker/stages",
                             json={"changes": [{"job_id": job, "stage": "offer"}]})).status_code in (403, 404)
    assert (await _row(database, me, job)).stage == "applied"


async def test_delete_forgets_a_job_never_applied_to(student, database):
    client, me = student
    job = await _seed_posting(database)
    assert (await client.post(f"/jobs/{job}/started")).status_code == 200
    assert (await client.delete(f"/applicants/{me}/applications/{job}/record")).status_code == 204
    assert await _row(database, me, job) is None


async def test_delete_remembers_a_sent_job_moved_back_to_in_progress(student, database):
    client, me = student
    job = await _applied(client, database)
    await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "in_progress"})
    assert (await client.delete(f"/applicants/{me}/applications/{job}/record")).status_code == 204
    assert (await _row(database, me, job)).stage == "skipped"
    assert (await client.post(f"/jobs/{job}/applied")).status_code == 200
    assert (await _row(database, me, job)).stage == "applied"


async def test_delete_lets_an_added_job_be_added_again(student, database):
    client, me = student
    link = {"url": f"{GREENHOUSE}?gh_jid={uuid.uuid4().int}", "company": "Meow", "title": "Engineer", "track_only": True}
    job = (await client.post("/jobs/added-by-link", json=link)).json()["job_id"]
    assert (await client.post(f"/jobs/{job}/applied")).status_code == 200
    assert (await client.delete(f"/applicants/{me}/applications/{job}/record")).status_code == 204
    assert await _row(database, me, job) is None
    again = await client.post("/jobs/added-by-link", json=link)
    assert again.json()["stage"] in ("saved", "in_progress")


async def test_delete_is_only_for_the_applicants_own_application(student, database):
    client, me = student
    job = await _applied(client, database)
    assert (await client.delete(f"/applicants/{uuid.uuid4()}/applications/{job}/record")).status_code in (403, 404)
    assert await _row(database, me, job) is not None


async def test_delete_leaves_a_skipped_job_skipped(student, database):
    client, me = student
    job = await _seed_posting(database)
    async with database() as session:
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id, stage) VALUES (:a, :j, 'skipped')"),
            {"a": me, "j": job},
        )
        await session.commit()
    assert (await client.delete(f"/applicants/{me}/applications/{job}/record")).status_code == 404
    assert (await _row(database, me, job)).stage == "skipped"


# --- The stage menu ---


async def test_the_stage_menu_moves_an_application_any_way_from_applied_on(student, database):
    client, me = student
    job = await _applied(client, database)

    for pick in ("offer", "interviewing", "rejected", "applied"):
        res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": pick})
        assert res.status_code == 200
        assert res.json() == {"job_id": job, "stage": pick}
        assert (await _row(database, me, job))[0] == pick


async def test_the_stage_menu_moves_an_applied_job_back_to_in_progress_and_keeps_its_data(student, database):
    client, me = student
    job = await _applied(client, database)
    applied_at = (await _row(database, me, job))[1]
    event = await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)
    assert event.status_code == 201

    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "in_progress"})
    assert res.status_code == 200
    assert res.json() == {"job_id": job, "stage": "in_progress"}
    assert await _row(database, me, job) == ("in_progress", applied_at)
    assert (await client.get(f"/applicants/{me}/events")).json()[0]["title"] == "Technical Interview"
    assert (await client.get(f"/jobs/{job}/applied")).json()["applied_at"] is None

    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "applied"})
    assert res.status_code == 200
    assert await _row(database, me, job) == ("applied", applied_at)


async def test_a_saved_job_moved_on_by_hand_gets_dated(student, database):
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "interviewing"})
    assert res.status_code == 200
    stage_now, applied_at = await _row(database, me, job)
    assert stage_now == "interviewing" and applied_at is not None


async def test_a_stage_with_applied_on_keeps_the_day_the_student_really_applied(student, database):
    # The Tracker Sheet import (KAN-545): an application made in October and
    # imported in November shows October, in every US and Asian time zone.
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    res = await client.put(
        f"/applicants/{me}/applications/{job}/stage",
        json={"stage": "interviewing", "applied_on": "2026-10-17"},
    )
    assert res.status_code == 200
    assert res.json() == {"job_id": job, "stage": "interviewing"}
    stage_now, applied_at = await _row(database, me, job)
    assert stage_now == "interviewing"
    assert applied_at.isoformat() == "2026-10-17T12:00:00+00:00"

    # It also corrects a date set already (the import marks applied first).
    await client.put(
        f"/applicants/{me}/applications/{job}/stage", json={"stage": "applied", "applied_on": "2026-10-19"}
    )
    assert (await _row(database, me, job))[1].isoformat() == "2026-10-19T12:00:00+00:00"
    # Without it, the date stays.
    await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "offer"})
    assert (await _row(database, me, job))[1].isoformat() == "2026-10-19T12:00:00+00:00"


async def test_applied_on_must_be_a_date(student, database):
    client, me = student
    job = await _applied(client, database)
    res = await client.put(
        f"/applicants/{me}/applications/{job}/stage", json={"stage": "applied", "applied_on": "last week"}
    )
    assert res.status_code == 422


async def test_the_stage_menu_never_offers_a_bookmark_or_skip(student, database):
    client, me = student
    job = await _applied(client, database)
    for pick in ("saved", "skipped"):
        res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": pick})
        assert res.status_code == 422


async def test_apply_puts_an_application_it_has_not_sent_at_needs_you(student, database):
    # Apply (KAN-544): a Handoff, a missing fact or a held application is Needs you
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "needs_you"})
    assert res.status_code == 200
    assert res.json() == {"job_id": job, "stage": "needs_you"}
    assert tuple(await _row(database, me, job)) == ("needs_you", None)


async def test_the_stage_menu_never_queues_an_application(student, database):
    # queued is the batch apply queue: the extension would fill the application
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")

    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "queued"})
    assert res.status_code == 422
    assert tuple(await _row(database, me, job)) == ("saved", None)


async def test_needs_you_never_takes_an_applied_application_back(student, database):
    client, me = student
    job = await _applied(client, database)
    await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "interviewing"})

    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "needs_you"})
    assert res.status_code == 409
    assert res.json()["detail"] == "You already applied to that job."
    stage_now, applied_at = await _row(database, me, job)
    assert stage_now == "interviewing" and applied_at is not None


async def test_needs_you_for_a_job_with_no_application_is_404(student, database):
    client, me = student
    job = await _seed_posting(database)
    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "needs_you"})
    assert res.status_code == 404


async def test_a_stage_for_a_job_with_no_application_is_404(student, database):
    client, me = student
    job = await _seed_posting(database)
    res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "offer"})
    assert res.status_code == 404


async def test_another_students_tracker_is_403(student, database):
    client, _ = student
    job = await _seed_posting(database)
    other = uuid.uuid4()
    assert (await client.put(
        f"/applicants/{other}/applications/{job}/stage", json={"stage": "offer"}
    )).status_code == 403
    assert (await client.get(f"/applicants/{other}/events")).status_code == 403


# --- Every stage past applied is still applied ---


async def test_the_applied_button_never_moves_a_later_stage_back(student, database):
    client, me = student
    job = await _applied(client, database)
    await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "interviewing"})

    assert (await client.post(f"/jobs/{job}/applied")).status_code == 200
    assert (await _row(database, me, job))[0] == "interviewing"


async def test_the_jobs_page_hides_a_job_past_applied(student, database):
    client, me = student
    job = await _applied(client, database)
    await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "rejected"})

    res = await client.get("/jobs")
    assert job not in [listing["id"] for listing in res.json()]


# --- Add Event ---


async def test_an_interview_moves_an_applied_application_to_interviewing(student, database):
    client, me = student
    job = await _applied(client, database)

    res = await client.post(f"/applicants/{me}/applications/{job}/events", json={
        **INTERVIEW, "note": "  Bring the system design notes  ", "meeting_url": "https://zoom.us/j/1",
    })
    assert res.status_code == 201
    body = res.json()
    assert body["stage"] == "interviewing"
    assert body["event"]["kind"] == "interview"
    assert body["event"]["status"] == "accepted"
    assert body["event"]["source"] == "manual"
    assert body["event"]["note"] == "Bring the system design notes"
    assert body["event"]["on_day"] is None
    assert (await _row(database, me, job))[0] == "interviewing"


async def test_an_assessment_due_on_a_day_keeps_the_day_and_the_stage(student, database):
    client, me = student
    job = await _applied(client, database)

    res = await client.post(f"/applicants/{me}/applications/{job}/events", json={
        "kind": "assessment", "title": "CodeSignal", "on_day": "2026-11-03",
    })
    assert res.status_code == 201
    assert res.json()["stage"] == "applied"
    assert res.json()["event"]["on_day"] == "2026-11-03"
    assert res.json()["event"]["at"] is None


async def test_an_interview_never_moves_an_offer_back(student, database):
    client, me = student
    job = await _applied(client, database)
    await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": "offer"})

    res = await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)
    assert res.json()["stage"] == "offer"


@pytest.mark.parametrize("body", [
    {"kind": "interview", "title": "Both", "at": "2026-11-04T19:00:00Z", "on_day": "2026-11-04"},
    {"kind": "interview", "title": "Neither"},
    {"kind": "interview", "title": "No zone", "at": "2026-11-04T19:00:00"},
    {"kind": "interview", "title": "   ", "on_day": "2026-11-04"},
    {"kind": "confirmation", "title": "Only from an email", "on_day": "2026-11-04"},
    {**INTERVIEW, "meeting_url": "javascript:alert(1)"},
])
async def test_add_event_refuses_a_bad_event(student, database, body):
    client, me = student
    job = await _applied(client, database)
    res = await client.post(f"/applicants/{me}/applications/{job}/events", json=body)
    assert res.status_code == 422


async def test_an_event_for_a_job_with_no_application_is_404(student, database):
    client, me = student
    job = await _seed_posting(database)
    res = await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)
    assert res.status_code == 404


async def test_events_come_a_page_at_a_time(student, database):
    client, me = student
    job = await _applied(client, database)
    url = f"/applicants/{me}/events"
    for n in range(5):
        await client.post(f"/applicants/{me}/applications/{job}/events", json={**INTERVIEW, "title": f"Round {n}"})

    async def page(**params):
        return (await client.get(url, params=params)).json()

    first = await page(limit=2)
    second = await page(limit=2, before=first[-1]["id"])
    third = await page(limit=2, before=second[-1]["id"])
    assert [e["title"] for e in [*first, *second, *third]] == [f"Round {n}" for n in (4, 3, 2, 1, 0)]
    assert await page(limit=2, before=third[-1]["id"]) == []
    assert (await client.get(url, params={"before": str(uuid.uuid4())})).status_code == 404
    for limit in (0, 101):
        assert (await client.get(url, params={"limit": limit})).status_code == 422


async def test_events_added_at_one_instant_are_neither_skipped_nor_repeated(student, database):
    client, me = student
    job = await _applied(client, database)
    made = {await _propose(database, me, job, title=f"Email {n}") for n in range(5)}
    async with database() as session:
        await session.execute(text("UPDATE application_events SET created_at = now()"))
        await session.commit()
    seen, before = [], None
    while page := (await client.get(
        f"/applicants/{me}/emails", params={"limit": 2, **({"before": before} if before else {})})).json():
        seen += [e["id"] for e in page]
        before = page[-1]["id"]
    assert len(seen) == 5 and set(seen) == made


async def test_emails_are_counted_apart_from_the_page(student, database):
    client, me = student
    job, other = await _applied(client, database), await _applied(client, database)
    first = await _propose(database, me, job)
    await _propose(database, me, other)
    await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)
    await client.put(f"/applicants/{me}/emails/read", json={"ids": [first], "read": True})
    url = f"/applicants/{me}/emails"
    assert (await client.get(f"{url}/count")).json() == {"total": 2, "unread": 1}
    assert [e["id"] for e in (await client.get(url, params={"job_id": job})).json()] == [first]


async def test_deleting_an_event_keeps_the_stage(student, database):
    client, me = student
    job = await _applied(client, database)
    added = (await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)).json()

    res = await client.delete(f"/applicants/{me}/events/{added['event']['id']}")
    assert res.status_code == 204
    assert (await client.get(f"/applicants/{me}/events")).json() == []
    assert (await _row(database, me, job))[0] == "interviewing"
    assert (await client.delete(f"/applicants/{me}/events/{added['event']['id']}")).status_code == 404


async def test_unsaving_a_job_deletes_its_events(student, database):
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")
    await client.post(f"/applicants/{me}/applications/{job}/events", json={
        "kind": "other", "title": "Coffee chat", "on_day": "2026-11-01",
    })

    assert (await client.delete(f"/jobs/{job}/saved")).status_code == 204
    assert (await client.get(f"/applicants/{me}/events")).json() == []


# --- Updates: proposed events, Accept and Dismiss ---


async def _propose(database, applicant_id, job_id, kind="interview", title="Interview invite") -> str:
    """A proposed event as the email tracker will write one; job_id None is
    an email that matched no application."""
    async with database() as session:
        event_id = await session.scalar(
            text(
                "INSERT INTO application_events"
                " (applicant_id, job_id, kind, status, source, title, at)"
                " VALUES (:a, :j, :k, 'proposed', 'gmail', :t, '2026-11-04T19:00:00Z') RETURNING id"
            ),
            {"a": applicant_id, "j": job_id, "k": kind, "t": title},
        )
        await session.commit()
    return str(event_id)


async def test_proposed_events_are_listed_apart_from_the_tracker(student, database):
    client, me = student
    job = await _applied(client, database)
    matched = await _propose(database, me, job)
    unmatched = await _propose(database, me, None, title="Thanks for applying")

    res = await client.get(f"/applicants/{me}/events", params={"status": "proposed"})
    assert res.status_code == 200
    # Newest first, the unmatched one with no job
    assert [(e["id"], e["job_id"]) for e in res.json()] == [(unmatched, None), (matched, job)]
    assert (await client.get(f"/applicants/{me}/events")).json() == []


async def test_accepting_an_update_moves_its_application_forward(student, database):
    client, me = student
    job = await _applied(client, database)
    event = await _propose(database, me, job)

    res = await client.post(f"/applicants/{me}/events/{event}/accept")
    assert res.status_code == 200
    assert res.json()["stage"] == "interviewing"
    assert res.json()["event"]["status"] == "accepted"
    assert [e["id"] for e in (await client.get(f"/applicants/{me}/events")).json()] == [event]
    # Decided once
    assert (await client.post(f"/applicants/{me}/events/{event}/accept")).status_code == 409
    assert (await client.post(f"/applicants/{me}/events/{event}/dismiss")).status_code == 409


async def test_wrong_job_and_couldnt_match_accept_onto_the_picked_application(student, database):
    client, me = student
    matched_to = await _applied(client, database)
    picked = await _applied(client, database)
    wrong = await _propose(database, me, matched_to)
    unmatched = await _propose(database, me, None, kind="rejection")

    res = await client.post(f"/applicants/{me}/events/{wrong}/accept", json={"job_id": picked})
    assert res.json()["event"]["job_id"] == picked
    assert (await _row(database, me, picked))[0] == "interviewing"
    assert (await _row(database, me, matched_to))[0] == "applied"

    # An unmatched update needs a pick, and only one of the student's own
    assert (await client.post(f"/applicants/{me}/events/{unmatched}/accept")).status_code == 422
    stranger = await _seed_posting(database)
    res = await client.post(f"/applicants/{me}/events/{unmatched}/accept", json={"job_id": stranger})
    assert res.status_code == 422
    res = await client.post(f"/applicants/{me}/events/{unmatched}/accept", json={"job_id": picked})
    assert res.json()["stage"] == "rejected"


async def test_dismissing_an_update_keeps_it_off_the_tracker(student, database):
    client, me = student
    job = await _applied(client, database)
    event = await _propose(database, me, job, kind="offer")

    assert (await client.post(f"/applicants/{me}/events/{event}/dismiss")).status_code == 204
    assert (await client.get(f"/applicants/{me}/events")).json() == []
    assert (await client.get(f"/applicants/{me}/events", params={"status": "proposed"})).json() == []
    assert (await _row(database, me, job))[0] == "applied"


async def test_another_students_update_is_404(student, database):
    client, me = student
    other = uuid.uuid4()
    await _seed_applicant_named(database, other)
    job = await _seed_posting(database)
    async with database() as session:
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id) VALUES (:a, :j)"),
            {"a": other, "j": job},
        )
        await session.commit()
    theirs = await _propose(database, other, job)
    assert (await client.post(f"/applicants/{me}/events/{theirs}/accept")).status_code == 404
    assert (await client.post(f"/applicants/{me}/events/{theirs}/dismiss")).status_code == 404


async def _seed_applicant_named(database, applicant_id: uuid.UUID) -> None:
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await session.execute(
            text(
                "INSERT INTO applicant_profiles (id, email, full_name)"
                " VALUES (:id, :email, 'Other Seeker')"
            ),
            {"id": applicant_id, "email": f"{applicant_id.hex[:8]}@example.com"},
        )
        await session.commit()


# --- The Inbox: emails and auto-filing ---


def test_only_an_email_that_would_move_its_application_needs_review():
    from app.queries.tracker import needs_review

    assert needs_review(stage.applied, kind.interview)
    assert needs_review(stage.saved, kind.rejection)
    assert needs_review(None, kind.confirmation)  # matched no application
    assert not needs_review(stage.applied, kind.confirmation)
    assert not needs_review(stage.applied, kind.assessment)
    assert not needs_review(stage.applied, kind.other)
    assert not needs_review(stage.offer, kind.interview)  # already past it


async def test_filing_an_email_files_or_asks_and_never_moves_a_stage(student, database):
    import datetime

    from app.queries.tracker import NewEvent, file_email

    client, me = student
    job = await _applied(client, database)

    def new(k):
        return NewEvent(kind=k, title=f"About {k}", at=datetime.datetime.now(datetime.UTC),
                        on_day=None, note=None, meeting_url=None)

    async with database() as session:
        filed = await file_email(session, me, uuid.UUID(job), new(kind.confirmation))
        asks = await file_email(session, me, uuid.UUID(job), new(kind.interview))
        stranger = await file_email(session, me, uuid.UUID(await _seed_posting(database)), new(kind.offer))
    assert filed.status.value == "accepted"
    assert asks.status.value == "proposed"
    # A job with no application of the student's is no match
    assert stranger.job_id is None and stranger.status.value == "proposed"
    assert (await _row(database, me, job))[0] == "applied"


async def test_the_inbox_lists_every_email_whatever_its_status(student, database):
    client, me = student
    job = await _applied(client, database)
    waiting = await _propose(database, me, job)
    dismissed = await _propose(database, me, job, kind="other", title="Hello")
    await client.post(f"/applicants/{me}/events/{dismissed}/dismiss")
    # A typed event is not an email
    await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)

    res = await client.get(f"/applicants/{me}/emails")
    assert res.status_code == 200
    assert {(e["id"], e["status"]) for e in res.json()} == {(waiting, "proposed"), (dismissed, "dismissed")}


async def test_an_emails_event_is_never_deleted(student, database):
    client, me = student
    job = await _applied(client, database)
    event = await _propose(database, me, job)
    await client.post(f"/applicants/{me}/events/{event}/accept")

    # It shows in Interviews & Dates once accepted, but stays a record
    assert (await client.delete(f"/applicants/{me}/events/{event}")).status_code == 404
    assert [e["id"] for e in (await client.get(f"/applicants/{me}/emails")).json()] == [event]


# --- read state (KAN-427) ---


async def _read_at(client, me) -> dict[str, str | None]:
    return {e["id"]: e["read_at"] for e in (await client.get(f"/applicants/{me}/emails")).json()}


async def test_an_email_arrives_unread_and_marks_read_and_unread(student, database):
    client, me = student
    job = await _applied(client, database)
    first = await _propose(database, me, job)
    second = await _propose(database, me, job, kind="other", title="Hello")
    assert await _read_at(client, me) == {first: None, second: None}

    body = {"ids": [first, second], "read": True}
    assert (await client.put(f"/applicants/{me}/emails/read", json=body)).status_code == 204
    read = await _read_at(client, me)
    assert read[first] and read[second]

    # Read again keeps the first time; unread clears only what it names
    await client.put(f"/applicants/{me}/emails/read", json={"ids": [first], "read": True})
    assert (await _read_at(client, me))[first] == read[first]
    await client.put(f"/applicants/{me}/emails/read", json={"ids": [first], "read": False})
    assert await _read_at(client, me) == {first: None, second: read[second]}


async def test_deciding_on_an_email_reads_it(student, database):
    client, me = student
    job = await _applied(client, database)
    accepted = await _propose(database, me, job)
    dismissed = await _propose(database, me, job, kind="other", title="Hello")
    await client.post(f"/applicants/{me}/events/{accepted}/accept")
    await client.post(f"/applicants/{me}/events/{dismissed}/dismiss")
    assert all((await _read_at(client, me)).values())


async def test_marking_read_is_all_or_none_and_only_the_students_emails(student, database):
    client, me = student
    job = await _applied(client, database)
    mine = await _propose(database, me, job)
    other = uuid.uuid4()
    await _seed_applicant_named(database, other)
    async with database() as session:
        await session.execute(
            text("INSERT INTO job_applications (applicant_id, job_id) VALUES (:a, :j)"),
            {"a": other, "j": job},
        )
        await session.commit()
    theirs = await _propose(database, other, job)

    body = {"ids": [mine, theirs], "read": True}
    assert (await client.put(f"/applicants/{me}/emails/read", json=body)).status_code == 404
    assert await _read_at(client, me) == {mine: None}
    # A typed event is not an email either
    added = (await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)).json()
    body = {"ids": [added["event"]["id"]], "read": True}
    assert (await client.put(f"/applicants/{me}/emails/read", json=body)).status_code == 404
    assert (await client.put(f"/applicants/{me}/emails/read", json={"ids": [], "read": True})).status_code == 422


# --- Apply by (KAN-429) ---


async def _listed(client, me, job) -> dict:
    rows = (await client.get(f"/applicants/{me}/applications")).json()
    return next(row for row in rows if row["job"]["id"] == job)


async def test_an_offer_is_kept_whole_and_cleared(student, database):
    client, me = student
    job = await _seed_posting(database)
    url = f"/applicants/{me}/applications/{job}/offer"
    typed = {"base_pay": 120000, "bonus": 5000.5, "location": "NYC", "answer_by": "2027-01-05"}
    assert (await client.put(url, json=typed)).status_code == 404
    await client.post(f"/jobs/{job}/saved")
    assert (await _listed(client, me, job))["offer"] is None

    assert (await client.put(url, json=typed)).status_code == 204
    offer = (await _listed(client, me, job))["offer"]
    assert offer == {**typed, "pay_per": "year", "start_on": None, "notes": None}
    for bad in ({"base_pay": -1}, {"pay_per": "month"}, {"answer_by": "soon"}, {"notes": "x" * 2001}):
        assert (await client.put(url, json=bad)).status_code == 422
    assert (await client.put(url, json={"pay_per": "hour"})).status_code == 204
    assert (await _listed(client, me, job))["offer"] is None


async def test_a_saved_job_takes_its_own_apply_by_and_clears_it(student, database):
    client, me = student
    job = await _seed_posting(database)
    await client.post(f"/jobs/{job}/saved")
    assert (await _listed(client, me, job))["apply_by"] is None

    res = await client.put(f"/applicants/{me}/applications/{job}/apply-by", json={"apply_by": "2026-11-10"})
    assert res.status_code == 204
    assert (await _listed(client, me, job))["apply_by"] == "2026-11-10"

    await client.put(f"/applicants/{me}/applications/{job}/apply-by", json={"apply_by": None})
    assert (await _listed(client, me, job))["apply_by"] is None


async def test_the_list_carries_the_postings_closing_date(student, database):
    client, me = student
    job = await _seed_posting(database)
    async with database() as session:
        await session.execute(
            text("UPDATE job_postings SET closes_at = '2026-12-01T23:59:00Z' WHERE id = :j"),
            {"j": job},
        )
        await session.commit()
    await client.post(f"/jobs/{job}/saved")
    assert (await _listed(client, me, job))["closes_at"].startswith("2026-12-01T23:59")


async def test_a_dismissed_follow_up_keeps_the_day_it_was_dismissed(student, database):
    client, me = student
    job = await _applied(client, database)
    assert (await _listed(client, me, job))["follow_up_dismissed_at"] is None

    url = f"/applicants/{me}/applications/{job}/follow-up/dismiss"
    assert (await client.post(url)).status_code == 204
    first = (await _listed(client, me, job))["follow_up_dismissed_at"]
    assert first is not None
    assert (await client.post(url)).status_code == 204
    assert (await _listed(client, me, job))["follow_up_dismissed_at"] == first
    assert (await _row(database, me, job))[0] == "applied"

    other = await _seed_posting(database)
    missing = f"/applicants/{me}/applications/{other}/follow-up/dismiss"
    assert (await client.post(missing)).status_code == 404


async def test_notes_are_kept_replaced_and_cleared(student, database):
    client, me = student
    job = await _seed_posting(database)
    url = f"/applicants/{me}/applications/{job}/notes"
    assert (await client.put(url, json={"notes": "Lee referred me"})).status_code == 404
    await client.post(f"/jobs/{job}/saved")
    assert (await _listed(client, me, job))["notes"] is None

    assert (await client.put(url, json={"notes": "Lee referred me\n$55/hour"})).status_code == 204
    assert (await _listed(client, me, job))["notes"] == "Lee referred me\n$55/hour"
    assert (await client.put(url, json={"notes": "a\x00b"})).status_code == 204
    assert (await _listed(client, me, job))["notes"] == "ab"
    assert (await client.put(url, json={"notes": "x" * 5001})).status_code == 422
    await client.put(url, json={"notes": "  "})
    assert (await _listed(client, me, job))["notes"] is None


async def test_apply_by_for_a_job_with_no_application_is_404(student, database):
    client, me = student
    job = await _seed_posting(database)
    body = {"apply_by": "2026-11-10"}
    assert (await client.put(f"/applicants/{me}/applications/{job}/apply-by", json=body)).status_code == 404
    bad = await client.put(f"/applicants/{me}/applications/{job}/apply-by", json={"apply_by": "soon"})
    assert bad.status_code == 422


# --- An event's end (KAN-429) ---


async def test_an_interview_keeps_its_end_time(student, database):
    client, me = student
    job = await _applied(client, database)
    body = {**INTERVIEW, "ends_at": "2026-11-04T20:30:00Z"}
    res = await client.post(f"/applicants/{me}/applications/{job}/events", json=body)
    assert res.status_code == 201
    assert res.json()["event"]["ends_at"].startswith("2026-11-04T20:30")
    listed = (await client.get(f"/applicants/{me}/events")).json()
    assert listed[0]["ends_at"].startswith("2026-11-04T20:30")
    # One with no end has none
    await client.post(f"/applicants/{me}/applications/{job}/events", json=INTERVIEW)
    assert [e["ends_at"] for e in (await client.get(f"/applicants/{me}/events")).json()].count(None) == 1


@pytest.mark.parametrize("body", [
    {**INTERVIEW, "ends_at": "2026-11-04T18:00:00Z"},  # before the start
    {**INTERVIEW, "ends_at": "2026-11-04T19:00:00Z"},  # at the start
    {**INTERVIEW, "ends_at": "2026-11-04T20:00:00"},  # no zone
    {"kind": "assessment", "title": "Due", "on_day": "2026-11-03", "ends_at": "2026-11-03T20:00:00Z"},
])
async def test_an_end_must_follow_a_timed_start(student, database, body):
    client, me = student
    job = await _applied(client, database)
    res = await client.post(f"/applicants/{me}/applications/{job}/events", json=body)
    assert res.status_code == 422


async def _sent(database, applicant_id, job_id, name, built=None, upload=None) -> None:
    async with database() as session:
        sent = await session.scalar(
            text(
                "INSERT INTO sent_resumes"
                " (applicant_id, storage_path, name, built_resume_id, uploaded_resume_id, job_posting_id)"
                " VALUES (:a, :path, :name, :built, :upload, :j) RETURNING id"
            ),
            {"a": applicant_id, "path": f"x/{uuid.uuid4()}.pdf", "name": name,
             "built": built, "upload": upload, "j": job_id},
        )
        await session.execute(
            text("UPDATE job_applications SET sent_resume_id = :s WHERE applicant_id = :a AND job_id = :j"),
            {"s": sent, "a": applicant_id, "j": job_id},
        )
        await session.commit()


async def _built(database, applicant_id, name, job_id=None):
    async with database() as session:
        built = await session.scalar(
            text(
                "INSERT INTO built_resumes (applicant_id, name, template, job_posting_id)"
                " VALUES (:a, :name, 'jakes', :j) RETURNING id"
            ),
            {"a": applicant_id, "name": name, "j": job_id},
        )
        await session.commit()
    return built


async def test_replies_are_counted_for_each_resume_sent(student, database):
    client, me = student
    base = await _built(database, me, "Old Name")
    async with database() as session:
        upload = await session.scalar(
            text("INSERT INTO resumes (applicant_id, original_filename) VALUES (:a, 'cv.pdf') RETURNING id"),
            {"a": me},
        )
        await session.commit()

    async def move(job, pick):
        res = await client.put(f"/applicants/{me}/applications/{job}/stage", json={"stage": pick})
        assert res.status_code == 200

    was_interviewing = await _applied(client, database)
    await _sent(database, me, was_interviewing, "Old Name", built=base)
    assert (await client.post(
        f"/applicants/{me}/applications/{was_interviewing}/events", json=INTERVIEW)).status_code == 201
    await move(was_interviewing, "rejected")

    waiting = await _applied(client, database)
    await _sent(database, me, waiting, "Old Name", built=base)
    assert (await client.post(
        f"/applicants/{me}/applications/{waiting}/events", json=INTERVIEW)).status_code == 201
    await move(waiting, "applied")

    for _ in range(2):
        job = await _applied(client, database)
        await _sent(database, me, job, "For Acme", built=await _built(database, me, "For Acme", job))
        await move(job, "interviewing")

    offered = await _applied(client, database)
    await _sent(database, me, offered, "first.pdf", upload=upload)
    await move(offered, "offer")

    gone = await _applied(client, database)
    await _sent(database, me, gone, "Deleted One")

    bare = await _applied(client, database)
    await move(bare, "rejected")

    saved = await _seed_posting(database)
    assert (await client.post(f"/jobs/{saved}/saved")).status_code == 200
    await _sent(database, me, saved, "Old Name", built=base)

    async with database() as session:
        await session.execute(text("UPDATE built_resumes SET name = 'New Name' WHERE id = :i"), {"i": base})
        await session.commit()

    res = await client.get(f"/applicants/{me}/resume-replies")
    assert res.status_code == 200
    rows = [(r["kind"], r["name"], r["applications"], r["replies"], r["interviews"]) for r in res.json()["rows"]]
    assert rows[:2] == [("resume", "New Name", 2, 1, 1), ("tailored", None, 2, 2, 2)]
    assert sorted(rows[2:], key=str) == sorted(
        [("resume", "cv.pdf", 1, 1, 1), ("deleted", "Deleted One", 1, 0, 0), ("none", None, 1, 1, 0)], key=str
    )


async def test_replies_are_empty_until_a_job_is_applied_to(student, database):
    client, me = student
    job = await _seed_posting(database)
    assert (await client.post(f"/jobs/{job}/saved")).status_code == 200

    assert (await client.get(f"/applicants/{me}/resume-replies")).json() == {"rows": []}


async def test_an_accept_and_a_dismiss_sent_at_once_decide_it_once(student, database):
    """Fault (2026-12-31 audit): the event was read without a lock, so both could see it proposed."""
    import asyncio

    client, me = student
    job = await _applied(client, database)
    event = await _propose(database, me, job)
    answers = await asyncio.gather(
        client.post(f"/applicants/{me}/events/{event}/accept"),
        client.post(f"/applicants/{me}/events/{event}/dismiss"),
    )
    codes = sorted(res.status_code for res in answers)
    assert codes[1] == 409 and codes[0] in (200, 204), codes


@pytest.mark.parametrize("field", ["title", "note"])
async def test_a_nul_byte_in_an_event_is_a_422_not_a_500(student, database, field):
    client, me = student
    job = await _applied(client, database)
    body = {**INTERVIEW, field: "a\u0000b"}
    assert (await client.post(f"/applicants/{me}/applications/{job}/events", json=body)).status_code == 422
