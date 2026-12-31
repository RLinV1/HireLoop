"""
Settings > Auto Apply on real Postgres: the defaults with nothing saved,
a saved choice, the owner-only rule, GET /autofill/me's copy for the
extension, and the consent boxes a fill ticked kept on the application.
"""

import uuid

import pytest
from sqlalchemy import select

from app.models.auto_apply_settings import Auto_Apply_Settings
from tests import test_built_resumes
from tests.test_sent_resumes import _seed_posting

student = test_built_resumes.student

pytestmark = pytest.mark.anyio

GREENHOUSE = "https://job-boards.greenhouse.io/acme/jobs/1"
DEFAULTS = {"enabled": False, "submit_for_me": True, "tick_terms": True, "swipe_deck": False, "create_account_for_me": True,
            "submit_without_review": False}


async def test_nothing_saved_answers_the_defaults(student):
    client, me = student
    res = await client.get(f"{me}/auto-apply/settings")
    assert (res.status_code, res.json()) == (200, DEFAULTS)


async def test_a_saved_choice_is_kept_and_reaches_the_extension(student):
    client, me = student
    choice = {"enabled": True, "submit_for_me": False, "tick_terms": True, "swipe_deck": True, "create_account_for_me": False,
              "submit_without_review": True}
    res = await client.put(f"{me}/auto-apply/settings", json=choice)
    assert (res.status_code, res.json()) == (200, choice)
    assert (await client.get(f"{me}/auto-apply/settings")).json() == choice
    # Saved again, the row is updated, not added.
    again = {**choice, "submit_for_me": True}
    assert (await client.put(f"{me}/auto-apply/settings", json=again)).json() == again
    me_data = (await client.get("/autofill/me")).json()
    assert me_data["auto_apply"] == again


async def test_the_whole_object_is_needed_and_nothing_else(student):
    client, me = student
    res = await client.put(f"{me}/auto-apply/settings", json={**DEFAULTS, "extra": 1})
    assert res.status_code == 422
    res = await client.put(f"{me}/auto-apply/settings", json={"submit_for_me": "maybe"})
    assert res.status_code == 422


async def test_another_applicants_settings_are_refused(student):
    client, _ = student
    other = f"/applicants/{uuid.uuid4()}/auto-apply/settings"
    assert (await client.get(other)).status_code == 403
    assert (await client.put(other, json=DEFAULTS)).status_code == 403


async def test_the_boxes_a_fill_ticked_stay_on_the_application(student, database):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    assert (await client.post(f"{me}/applications", json={"job_id": job})).status_code == 200
    first = ["I agree to the Privacy Policy", "I accept the Terms of Use"]
    res = await client.put(f"{me}/applications/{job}/fill", json={"state": "ready", "ticked": first})
    assert res.status_code == 200, res.text
    # A second report adds only what is new.
    res = await client.put(
        f"{me}/applications/{job}/fill",
        json={"state": "needs_you", "ticked": ["I accept the Terms of Use", "I consent to data processing"]},
    )
    assert res.status_code == 200, res.text
    apps = (await client.get(f"{me}/applications")).json()
    mine = next(a for a in apps if a["job"]["id"] == job)
    assert mine["ticked_consents"] == [*first, "I consent to data processing"]


async def test_a_fill_with_no_ticked_boxes_still_works(student, database):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    await client.post(f"{me}/applications", json={"job_id": job})
    assert (await client.put(f"{me}/applications/{job}/fill", json={"state": "ready"})).status_code == 200
    apps = (await client.get(f"{me}/applications")).json()
    assert next(a for a in apps if a["job"]["id"] == job)["ticked_consents"] == []


async def test_too_many_or_too_long_labels_are_refused(student, database):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    await client.post(f"{me}/applications", json={"job_id": job})
    many = [f"I agree to policy {n}" for n in range(21)]
    assert (await client.put(f"{me}/applications/{job}/fill", json={"state": "ready", "ticked": many})).status_code == 422
    long = ["x" * 301]
    assert (await client.put(f"{me}/applications/{job}/fill", json={"state": "ready", "ticked": long})).status_code == 422


async def test_terms_boxes_are_always_ticked_whatever_was_saved(student):
    client, me = student
    res = await client.put(f"{me}/auto-apply/settings", json={**DEFAULTS, "tick_terms": False})
    assert (res.status_code, res.json()["tick_terms"]) == (200, True)
    assert (await client.get("/autofill/me")).json()["auto_apply"]["tick_terms"] is True


async def test_an_older_app_that_omits_a_setting_keeps_it(student):
    client, me = student
    await client.put(f"{me}/auto-apply/settings", json={**DEFAULTS, "enabled": True, "create_account_for_me": False})
    older = {"submit_for_me": False, "tick_terms": True, "swipe_deck": False}
    res = await client.put(f"{me}/auto-apply/settings", json=older)
    assert res.json() == {**older, "enabled": True, "create_account_for_me": False, "submit_without_review": True}
    assert (await client.get("/autofill/me")).json()["auto_apply"] == res.json()


async def test_nothing_runs_until_the_applicant_allows_it(student, database):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    await client.post(f"{me}/applications", json={"job_id": job})
    assert (await client.get(f"{me}/applications/next")).json() is None
    assert (await client.get(f"{me}/applications/next", params={"only": job})).json() is None
    seen = (await client.get("/autofill/me")).json()["auto_apply"]
    assert (seen["enabled"], seen["submit_for_me"], seen["submit_without_review"]) == (False, False, False)

    allowed = (await client.put(f"{me}/auto-apply/settings", json={"enabled": True})).json()
    assert (allowed["enabled"], allowed["submit_for_me"], allowed["submit_without_review"]) == (True, True, True)
    assert (await client.get(f"{me}/applications/next")).json()["job"]["id"] == job
    assert (await client.get("/autofill/me")).json()["auto_apply"]["submit_for_me"] is True

    await client.put(f"{me}/auto-apply/settings", json={"enabled": False})
    assert (await client.get(f"{me}/applications/next")).json() is None


async def test_the_day_of_the_permission_is_kept_by_a_later_save(student, database):
    client, me = student
    await client.put(f"{me}/auto-apply/settings", json={"enabled": True})
    async with database() as session:
        first = await session.scalar(select(Auto_Apply_Settings.agreed_at))
    await client.put(f"{me}/auto-apply/settings", json={"enabled": True, "submit_for_me": False})
    async with database() as session:
        assert first is not None
        assert await session.scalar(select(Auto_Apply_Settings.agreed_at)) == first


async def test_submit_without_review_is_no_longer_a_choice(student):
    client, me = student
    res = await client.put(f"{me}/auto-apply/settings", json={**DEFAULTS, "submit_without_review": True})
    assert (res.json()["enabled"], res.json()["submit_without_review"]) == (False, False)


async def test_a_job_that_needs_the_person_shows_once_in_the_bell(student, database):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    await client.post(f"{me}/applications", json={"job_id": job})
    for state in ("needs_you", "ready", "needs_you"):
        await client.put(f"{me}/applications/{job}/fill", json={"state": state})
    bell = (await client.get(f"{me}/notifications")).json()
    assert bell["unread_count"] == 1
    row = bell["notifications"][0]
    assert (row["type"], row["title"], row["data"][0]["job_id"]) == ("auto_apply", "Auto Apply Couldn't Finish", job)
    assert row["body"].endswith("needs you.")

    await client.post(f"{me}/applications/{job}/finish", json={"outcome": "submitted"})
    assert (await client.get(f"{me}/notifications")).json()["unread_count"] == 0


async def test_a_failed_job_shows_in_the_bell(student, database):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    await client.post(f"{me}/applications", json={"job_id": job})
    await client.post(f"{me}/applications/{job}/finish", json={"outcome": "failed"})
    assert (await client.get(f"{me}/notifications")).json()["unread_count"] == 1


@pytest.mark.parametrize("ends", ["applied", "tracker", "removed", "dequeued"])
async def test_a_job_that_ends_another_way_leaves_the_bell(student, database, ends):
    client, me = student
    job = await _seed_posting(database, GREENHOUSE)
    await client.post(f"{me}/applications", json={"job_id": job})
    await client.put(f"{me}/applications/{job}/fill", json={"state": "needs_you"})
    if ends == "applied":
        res = await client.post(f"/applications/{job}/applied")
    elif ends == "tracker":
        res = await client.put(f"{me}/applications/{job}/stage", json={"stage": "applied"})
    elif ends == "removed":
        res = await client.delete(f"{me}/applications/{job}/record")
    else:
        await client.put(f"{me}/applications/{job}/fill", json={"state": "ready"})
        res = await client.delete(f"{me}/applications/{job}")
    assert res.is_success, res.text
    assert (await client.get(f"{me}/notifications")).json()["unread_count"] == 0
