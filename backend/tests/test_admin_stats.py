import datetime
import uuid

import pytest
from sqlalchemy import text

from app import deps
from app.models.fill_events import Fill_Event
from tests.test_admin_accounts import _call, people  # noqa: F401

pytestmark = pytest.mark.anyio

QUIET = {
    "active_users": 0, "new_users": 0, "applications_filled": 0, "pages_with_failures": 0, "fields_filled": 0,
    "fields_failed": 0, "fields_need_you": 0, "applications_sent": 0,
}


def _event(now, days, system="workday", final_step=None, filled=8, failed=0, needs_you=0):
    return Fill_Event(
        created_at=now - datetime.timedelta(days=days), job_system=system, engine_version="1", extension_version="1",
        mode="single", fields=filled + failed + needs_you, filled=filled, guessed=0, needs_you=needs_you,
        failed=failed, errors={}, duration_ms=1, final_step=final_step,
    )


async def test_the_stats_cover_every_day_and_each_hiring_system(database, people):  # noqa: F811
    now = datetime.datetime.now(datetime.UTC)
    await deps._mark_seen(people.ids["sam"])
    await deps._mark_seen(people.ids["sam"])
    await deps._mark_seen(people.ids["leo"])
    await deps._mark_seen(people.ids["ivan"])
    async with database() as s:
        await s.execute(text("UPDATE applicant_profiles SET created_at = now() - interval '40 days'"))
        await s.execute(
            text("UPDATE applicant_profiles SET last_seen_at = now() - interval '6 minutes' WHERE id = :id"),
            {"id": people.ids["ivan"]},
        )
        s.add_all([
            _event(now, 0, final_step=False, failed=2),
            _event(now, 0, final_step=True),
            _event(now, 1, system="lever", needs_you=3),
            _event(now, 9, system="lever"),
        ])
        for stage, sent in (("applied", now), ("saved", None), ("queued", None), ("needs_you", None), ("in_progress", None)):
            job = uuid.uuid4()
            await s.execute(
                text(
                    "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                    " VALUES (:j, 'Role', 'published', 'Acme', :url, 'student')"
                ),
                {"j": job, "url": f"https://example.com/{job}"},
            )
            await s.execute(
                text("INSERT INTO job_applications (applicant_id, job_id, stage, applied_at) VALUES (:a, :j, :s, :at)"),
                {"a": people.ids["sam"], "j": job, "s": stage, "at": sent},
            )
        await s.commit()

    people.as_("maya")
    stats = (await _call("GET", "/admin/stats?days=7")).json()
    assert (stats["online"], stats["in_progress"]) == (2, 3)
    today = now.date()
    assert [day["day"] for day in stats["days"]] == [
        (today - datetime.timedelta(days=ago)).isoformat() for ago in range(6, -1, -1)
    ]
    assert stats["days"][-1] == QUIET | {
        "day": today.isoformat(), "active_users": 3, "applications_filled": 1, "pages_with_failures": 1,
        "fields_filled": 16, "fields_failed": 2, "applications_sent": 1,
    }
    assert stats["days"][-2] == QUIET | {
        "day": (today - datetime.timedelta(days=1)).isoformat(), "applications_filled": 1, "fields_filled": 8,
        "fields_need_you": 3,
    }
    assert stats["days"][0] == QUIET | {"day": (today - datetime.timedelta(days=6)).isoformat()}
    assert stats["systems"] == [
        {"job_system": "lever", "applications_filled": 1, "pages_with_failures": 0, "fields_filled": 8,
         "fields_failed": 0, "fields_need_you": 3},
        {"job_system": "workday", "applications_filled": 1, "pages_with_failures": 1, "fields_filled": 16,
         "fields_failed": 2, "fields_need_you": 0},
    ]


async def test_only_admins_read_the_stats_and_only_for_a_known_range(people):  # noqa: F811
    people.as_("sam")
    assert (await _call("GET", "/admin/stats")).status_code == 403
    people.as_("maya")
    assert (await _call("GET", "/admin/stats?days=90")).status_code == 422
