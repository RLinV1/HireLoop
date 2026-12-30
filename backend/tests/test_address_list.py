import uuid

import httpx
import pytest

from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import address_list

pytestmark = pytest.mark.anyio


@pytest.fixture(autouse=True)
def census(monkeypatch):
    monkeypatch.delenv("ADDRESS_LOOKUP", raising=False)
    seen: list[httpx.Request] = []
    state = {"matches": [], "status": 200, "down": False}

    def handler(request):
        seen.append(request)
        if state["down"]:
            raise httpx.ConnectError("down")
        return httpx.Response(state["status"], json={"result": {"addressMatches": state["matches"]}})

    monkeypatch.setattr(address_list, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    state["seen"] = seen
    return state


def match(line, zip_code):
    return {"matchedAddress": line, "addressComponents": {"zip": zip_code}}


async def find(field, **known):
    return await address_list.search_address(field, **known)


async def test_a_zip_fills_its_city_and_county():
    [found] = await find("postal_code", postal_code="11790")
    assert (found.name, found.place) == ("11790", "Stony Brook, NY")
    assert found.fill == {"postal_code": "11790", "address_city": "Stony Brook", "county": "Suffolk"}


async def test_a_whole_zip_wins_over_a_city_it_is_not_in():
    [found] = await find("postal_code", postal_code="11790", address_city="Brooklyn", county="Kings")
    assert found.fill["address_city"] == "Stony Brook"
    assert found.fill["county"] == "Suffolk"


async def test_the_zips_listed_are_the_citys_own():
    found = await find("postal_code", address_city="Brooklyn", county="Kings County")
    assert found and {f.place for f in found} == {"Brooklyn, NY"}


async def test_the_cities_listed_are_the_zips_own_until_another_is_typed():
    assert [f.name for f in await find("address_city", postal_code="11790")] == ["Stony Brook"]
    moved = (await find("address_city", address_city="austin", postal_code="11790", county="Suffolk"))[0]
    assert (moved.name, moved.place) == ("Austin", "TX")
    assert moved.fill["postal_code"] is None
    assert moved.fill["county"] != "Suffolk"


async def test_cities_that_share_a_name_say_their_state():
    found = await find("address_city", address_city="springfield")
    assert len({f.place for f in found if f.name == "Springfield"}) > 1


async def test_a_county_lists_only_its_own_cities():
    rows = address_list.zip_rows()
    kings = {r.city for r in rows if r.county == "Kings"}
    found = await find("address_city", address_city="br", county="Kings")
    assert found and {f.name for f in found} <= kings


async def test_a_county_keeps_a_city_and_zip_that_are_in_it():
    found = await find("county", county="suff", postal_code="11790", address_city="Stony Brook")
    assert [(f.name, f.place) for f in found] == [("Suffolk", "NY")]
    assert found[0].fill == {"postal_code": "11790", "address_city": "Stony Brook", "county": "Suffolk"}


async def test_nothing_known_and_nothing_typed_lists_nothing():
    for field in ("postal_code", "address_city", "county", "address_line1"):
        assert await find(field) == []


async def test_a_street_is_looked_up_in_the_chosen_zip_only(census):
    census["matches"] = [match("350 5TH AVE, NEW YORK, NY, 10118", "10118"), match("350 5TH AVE, BROOKLYN, NY, 11215", "11215")]
    [found] = await find("address_line1", address_line1="350 5th", postal_code="10118", address_city="New York")
    assert (found.name, found.place) == ("350 5th Ave", "New York, NY 10118")
    assert found.fill["postal_code"] == "10118"
    [request] = census["seen"]
    assert request.url.host == "geocoding.geo.census.gov"
    assert request.url.params["address"] == "350 5th, 10118"


async def test_a_street_in_a_city_brings_its_zip(census):
    census["matches"] = [match("1 E MAIN ST, STONY BROOK, NY, 11790", "11790")]
    [found] = await find("address_line1", address_line1="1 east main st apt 4b", address_city="Stony Brook")
    assert found.name == "1 E Main St apt 4b"
    assert found.fill == {"postal_code": "11790", "address_city": "Stony Brook", "county": "Suffolk"}
    assert census["seen"][0].url.params["address"] == "1 east main st, Stony Brook, NY"


@pytest.mark.parametrize("known", [
    {"address_line1": "350 5th Ave"},
    {"address_line1": "5th Ave", "postal_code": "10118"},
    {"address_line1": "350", "postal_code": "10118"},
    {"address_line1": "350 5th Ave", "address_city": "Springfield"},
])
async def test_too_little_to_go_on_sends_nothing(census, known):
    assert await find("address_line1", **known) == []
    assert census["seen"] == []


async def test_the_switch_sends_nothing(census, monkeypatch):
    monkeypatch.setenv("ADDRESS_LOOKUP", "0")
    assert await find("address_line1", address_line1="350 5th Ave", postal_code="10118") == []
    assert census["seen"] == []
    assert await find("postal_code", postal_code="11790")


@pytest.mark.parametrize("trouble", [{"status": 503}, {"down": True}])
async def test_a_failed_lookup_is_no_suggestions(census, trouble):
    census.update(trouble)
    assert await find("address_line1", address_line1="350 5th Ave", postal_code="10118") == []


async def test_the_route_needs_a_sign_in_and_answers_the_fill():
    transport = httpx.ASGITransport(app=app)
    body = {"field": "postal_code", "postal_code": "11790", "address_city": None}
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        assert (await client.post("/places/address", json=body)).status_code == 401
        app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
            id=uuid.uuid4(), email="sam@example.com", full_name="Sam Seeker",
            account_type=AccountType.APPLICANT, onboarding_completed=True)
        try:
            answer = await client.post("/places/address", json=body)
        finally:
            app.dependency_overrides.pop(get_current_account)
    assert answer.json() == [{
        "name": "11790", "place": "Stony Brook, NY",
        "fill": {"postal_code": "11790", "address_city": "Stony Brook", "county": "Suffolk"},
    }]
