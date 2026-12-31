import uuid
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import text

from app.config import get_settings
from app.deps import get_current_account, load_account
from app.main import app
from app.schemas.auth import AccountType

pytestmark = pytest.mark.anyio

PEOPLE = {"owner": False, "maya": True, "ivan": True, "sam": False, "leo": False}


@pytest.fixture
async def people(database, monkeypatch):
    monkeypatch.setattr(get_settings(), "hireloop_admins", "owner@example.com")
    ids = {name: uuid.uuid4() for name in PEOPLE}
    async with database() as s:
        for name, admin in PEOPLE.items():
            await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": ids[name]})
            await s.execute(
                text(
                    "INSERT INTO applicant_profiles (id, email, full_name, is_admin)"
                    " VALUES (:id, :e, :n, :a)"
                ),
                {"id": ids[name], "e": f"{name}@example.com", "n": name.title(), "a": admin},
            )
        await s.commit()

    def as_(name):
        async def account():
            async with database() as db:
                return await load_account(db, ids[name], AccountType.APPLICANT)

        app.dependency_overrides[get_current_account] = account

    yield SimpleNamespace(ids=ids, as_=as_)
    app.dependency_overrides.pop(get_current_account, None)


@pytest.fixture(autouse=True)
def erased(monkeypatch):
    gone = []

    async def erase(account_id):
        gone.append(account_id)

    async def sign_ins(ids):
        return {}

    monkeypatch.setattr("app.routers.admin_accounts.erase_account", erase)
    monkeypatch.setattr("app.routers.admin_accounts.last_sign_ins", sign_ins)
    return gone


async def _call(method, path, **kwargs):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as api:
        return await api.request(method, path, **kwargs)


async def _is_admin(database, account_id):
    async with database() as s:
        return await s.scalar(text("SELECT is_admin FROM applicant_profiles WHERE id = :id"), {"id": account_id})


async def _set(people, name, on):
    return await _call("PUT", f"/admin/users/{people.ids[name]}/admin", json={"is_admin": on})


async def test_the_owner_makes_and_revokes_an_admin_at_once(database, people):
    people.as_("sam")
    assert (await _call("GET", "/admin/users")).status_code == 403
    people.as_("owner")
    assert (await _set(people, "sam", True)).status_code == 204
    people.as_("sam")
    assert (await _call("GET", "/admin/users")).status_code == 200
    people.as_("owner")
    assert (await _set(people, "sam", False)).status_code == 204
    people.as_("sam")
    assert (await _call("GET", "/admin/users")).status_code == 403


async def test_a_promoted_admin_cannot_make_or_revoke_admins(database, people):
    people.as_("maya")
    assert (await _set(people, "sam", True)).status_code == 403
    assert (await _set(people, "ivan", False)).status_code == 403
    assert (await _set(people, "maya", False)).status_code == 403
    assert await _is_admin(database, people.ids["sam"]) is False
    assert await _is_admin(database, people.ids["ivan"]) is True


async def test_no_one_revokes_the_owner(people):
    people.as_("owner")
    assert (await _set(people, "owner", False)).status_code == 403


@pytest.mark.parametrize(("who", "target", "status"), [
    ("owner", "sam", 204),
    ("owner", "maya", 204),
    ("owner", "owner", 403),
    ("maya", "sam", 204),
    ("maya", "ivan", 403),
    ("maya", "maya", 403),
    ("maya", "owner", 403),
    ("sam", "leo", 403),
    ("sam", "sam", 403),
])
async def test_who_may_delete_whom(people, erased, who, target, status):
    people.as_(who)
    res = await _call("DELETE", f"/admin/users/{people.ids[target]}")
    assert res.status_code == status
    assert erased == ([people.ids[target]] if status == 204 else [])


async def test_no_one_becomes_an_admin_while_being_deleted(people, monkeypatch):
    import asyncio

    order = []

    async def erase(account_id):
        promotion = asyncio.create_task(_set(people, "sam", True))
        promotion.add_done_callback(lambda _: order.append("promoted"))
        await asyncio.sleep(0.3)
        order.append("erased")
        waiting.append(promotion)

    waiting = []
    monkeypatch.setattr("app.routers.admin_accounts.erase_account", erase)
    people.as_("owner")
    assert (await _call("DELETE", f"/admin/users/{people.ids['sam']}")).status_code == 204
    await asyncio.gather(*waiting)
    assert order == ["erased", "promoted"]


async def test_an_unknown_user_is_not_found(people, erased):
    people.as_("owner")
    assert (await _call("DELETE", f"/admin/users/{uuid.uuid4()}")).status_code == 404
    assert (await _call("PUT", f"/admin/users/{uuid.uuid4()}/admin", json={"is_admin": True})).status_code == 404
    assert erased == []


async def test_the_list_shows_every_user_and_their_role(people):
    people.as_("maya")
    body = (await _call("GET", "/admin/users")).json()
    assert body["total"] == 5
    assert {u["email"].split("@")[0]: u["role"] for u in body["users"]} == {
        "owner": "owner", "maya": "admin", "ivan": "admin", "sam": "user", "leo": "user",
    }
    assert set(body["users"][0]) == {
        "id", "email", "full_name", "role", "joined_at", "last_sign_in_at", "signs_in_with",
        "onboarding_completed", "saved", "in_progress", "applied", "resumes",
    }


async def test_search_and_the_admins_tab(people):
    people.as_("maya")
    async def names(**params):
        return {u["full_name"] for u in (await _call("GET", "/admin/users", params=params)).json()["users"]}

    assert await names(q="SAM@") == {"Sam"}
    assert await names(q="%") == set()
    assert await names(admins=True) == {"Owner", "Maya", "Ivan"}


async def test_the_counts_are_each_users_own(database, people):
    async with database() as s:
        for stage in ("saved", "queued", "applied", "interviewing"):
            job = uuid.uuid4()
            await s.execute(
                text(
                    "INSERT INTO job_postings (id, title, status, company_name, apply_url, experience_level)"
                    " VALUES (:j, 'Role', 'published', 'Acme', :url, 'student')"
                ),
                {"j": job, "url": f"https://example.com/{job}"},
            )
            await s.execute(
                text("INSERT INTO job_applications (applicant_id, job_id, stage) VALUES (:a, :j, :s)"),
                {"a": people.ids["sam"], "j": job, "s": stage},
            )
        await s.execute(text("INSERT INTO resumes (applicant_id) VALUES (:a)"), {"a": people.ids["sam"]})
        await s.commit()
    people.as_("maya")
    users = {u["full_name"]: u for u in (await _call("GET", "/admin/users")).json()["users"]}
    keys = ("saved", "in_progress", "applied", "resumes")
    assert [users["Sam"][k] for k in keys] == [1, 1, 2, 1]
    assert [users["Leo"][k] for k in keys] == [0, 0, 0, 0]


async def test_the_tab_counts(people):
    people.as_("maya")
    assert (await _call("GET", "/admin/counts")).json() == {"users": 5, "admins": 3, "waiting": 0, "feedback": 0, "duplicates": 0}


@pytest.mark.parametrize(("who", "admin", "owner"), [("owner", True, True), ("maya", True, False), ("sam", False, False)])
async def test_me_says_who_is_an_admin(people, who, admin, owner):
    people.as_(who)
    body = (await _call("GET", "/auth/me")).json()
    assert (body["is_admin"], body["is_owner"]) == (admin, owner)


@pytest.mark.parametrize("path", [
    "/admin/fill-reports",
    "/admin/fill-health",
    "/admin/scrape-health",
    "/admin/resume-reading",
    "/admin/actions",
])
async def test_app_health_and_reports_are_the_owners_alone(people, path):
    people.as_("maya")
    assert (await _call("GET", path)).status_code == 403


async def _actions(people):
    people.as_("owner")
    body = (await _call("GET", "/admin/actions")).json()
    assert body["total"] == len(body["actions"])
    return [(a["action"], a["admin_email"], a["account_email"]) for a in body["actions"]]


async def test_each_admin_action_leaves_one_row(database, people):
    owner, maya, sam, leo = (f"{name}@example.com" for name in ("owner", "maya", "sam", "leo"))
    people.as_("owner")
    for on in (True, True, False):
        assert (await _set(people, "sam", on)).status_code == 204
    people.as_("maya")
    assert (await _call("DELETE", f"/admin/users/{people.ids['ivan']}")).status_code == 403
    assert (await _call("DELETE", f"/admin/users/{people.ids['leo']}")).status_code == 204
    assert await _actions(people) == [
        ("deleted_account", maya, leo),
        ("revoked_admin", owner, sam),
        ("made_admin", owner, sam),
    ]


async def test_a_waitlist_decision_leaves_one_row(database, people, monkeypatch):
    async def sent(email):
        return True

    monkeypatch.setattr("app.routers.admin_accounts.send_approval_email", sent)
    entry = uuid.uuid4()
    async with database() as s:
        await s.execute(
            text("INSERT INTO waitlist_entries (id, email, reason) VALUES (:id, 'new@example.com', 'Hi')"),
            {"id": entry},
        )
        await s.commit()
    people.as_("maya")
    for act in ("approve", "approve", "decline"):
        assert (await _call("POST", f"/admin/waitlist/{entry}/{act}")).status_code == 200
    assert [action for action, *_ in await _actions(people)] == ["declined_request", "approved_request"]


async def test_the_record_outlives_an_account_and_drops_rows_past_a_year(database, people):
    people.as_("maya")
    assert (await _call("DELETE", f"/admin/users/{people.ids['leo']}")).status_code == 204
    async with database() as s:
        await s.execute(text("DELETE FROM applicant_profiles WHERE id = :id"), {"id": people.ids["maya"]})
        await s.commit()
    assert await _actions(people) == [("deleted_account", "maya@example.com", "leo@example.com")]
    async with database() as s:
        await s.execute(text("UPDATE admin_actions SET created_at = now() - interval '366 days'"))
        await s.commit()
    assert (await _set(people, "sam", True)).status_code == 204
    assert [action for action, *_ in await _actions(people)] == ["made_admin"]
