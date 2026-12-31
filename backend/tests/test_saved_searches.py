import httpx
import pytest

from app import deps
from app.main import app
from app.routers import saved_searches
from app.schemas.auth import AccountType, AuthenticatedAccount
from tests.test_company_follows import _applicant

pytestmark = pytest.mark.anyio


def _signed_in(applicant_id) -> None:
    app.dependency_overrides[deps.get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )


@pytest.fixture
async def client():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        yield client
    app.dependency_overrides.clear()


async def test_a_search_is_kept_replaced_by_name_and_deleted(client, database):
    me = await _applicant(database)
    _signed_in(me)
    base = f"/applicants/{me}/saved-searches"
    assert (await client.get(base)).json() == []

    first = (await client.post(base, json={"name": " NYC SWE ", "query": "role=swe"})).json()
    assert (first["name"], first["query"]) == ("NYC SWE", "role=swe")
    again = (await client.post(base, json={"name": "NYC SWE", "query": "role=swe&visa=sponsors"})).json()
    assert again["id"] == first["id"]
    await client.post(base, json={"name": "data", "query": "role=data"})
    assert [s["name"] for s in (await client.get(base)).json()] == ["data", "NYC SWE"]

    assert (await client.delete(f"{base}/{first['id']}")).status_code == 204
    assert (await client.delete(f"{base}/{first['id']}")).status_code == 404


async def test_searches_are_private_and_checked(client, database, monkeypatch):
    me, other = await _applicant(database), await _applicant(database, email="pat@example.com")
    _signed_in(me)
    base = f"/applicants/{me}/saved-searches"
    mine = (await client.post(base, json={"name": "a", "query": "q=1"})).json()["id"]
    for bad in ({"name": " ", "query": "q=1"}, {"name": "b", "query": ""}, {"name": "x" * 61, "query": "q=1"}):
        assert (await client.post(base, json=bad)).status_code == 422

    monkeypatch.setattr(saved_searches, "MOST_SEARCHES", 1)
    assert (await client.post(base, json={"name": "b", "query": "q=1"})).status_code == 409
    assert (await client.post(base, json={"name": "a", "query": "q=2"})).status_code == 200

    _signed_in(other)
    assert (await client.get(base)).status_code in (403, 404)
    assert (await client.delete(f"/applicants/{other}/saved-searches/{mine}")).status_code == 404
