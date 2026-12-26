import pytest
from sqlalchemy import text

from app.config import get_settings
from tests.test_admin_accounts import _call, people  # noqa: F401

pytestmark = pytest.mark.anyio

NOTE = {"kind": "idea", "message": "  Let me sort by pay.  "}


async def test_feedback_reaches_the_admins_who_can_mark_it_done(people):  # noqa: F811
    people.as_("sam")
    assert (await _call("POST", "/feedback", json=NOTE)).status_code == 204
    people.as_("maya")
    assert (await _call("GET", "/admin/counts")).json()["feedback"] == 1
    page = (await _call("GET", "/admin/feedback")).json()
    [entry] = page["entries"]
    assert (entry["kind"], entry["message"], entry["email"], entry["done"]) == (
        "idea", "Let me sort by pay.", "sam@example.com", False,
    )
    assert page["counts"] == {"new": 1, "done": 0}

    assert (await _call("PUT", f"/admin/feedback/{entry['id']}", json={"done": True})).status_code == 204
    assert (await _call("GET", "/admin/feedback")).json()["entries"] == []
    assert len((await _call("GET", "/admin/feedback?status=done")).json()["entries"]) == 1
    assert (await _call("PUT", f"/admin/feedback/{people.ids['sam']}", json={"done": True})).status_code == 404


@pytest.mark.parametrize("body", [
    {"kind": "praise", "message": "x"}, {"kind": "idea", "message": "   "}, {"kind": "idea", "message": "x" * 2001},
    {"kind": "idea", "message": "a\x00b"}, {"kind": "idea", "message": "x", "email": "maya@example.com"},
])
async def test_a_bad_body_is_refused(people, body):  # noqa: F811
    people.as_("sam")
    assert (await _call("POST", "/feedback", json=body)).status_code == 422


async def test_only_admins_read_feedback(people):  # noqa: F811
    people.as_("sam")
    assert (await _call("GET", "/admin/feedback")).status_code == 403
    assert (await _call("PUT", f"/admin/feedback/{people.ids['sam']}", json={"done": True})).status_code == 403


async def test_feedback_is_capped_a_day_and_goes_with_the_account(database, people, monkeypatch):  # noqa: F811
    monkeypatch.setattr(get_settings(), "feedback_daily_cap", 1)
    people.as_("sam")
    assert (await _call("POST", "/feedback", json=NOTE)).status_code == 204
    assert (await _call("POST", "/feedback", json=NOTE)).status_code == 429
    async with database() as s:
        await s.execute(text("DELETE FROM auth.users WHERE id = :id"), {"id": people.ids["sam"]})
        await s.commit()
        assert await s.scalar(text("SELECT count(*) FROM feedback")) == 0
