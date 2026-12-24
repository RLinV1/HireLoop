import uuid

import httpx
import pytest

from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services.place_list import search_places


@pytest.mark.parametrize(("typed", "first"), [
    ("brook", "Brooklyn, NY"),
    ("Brooklyn, New York", "Brooklyn, NY"),
    ("brooklyn ny", "Brooklyn, NY"),
    ("New York", "New York, NY"),
    ("nyc", "New York, NY"),
    ("sf", "San Francisco, CA"),
    ("aust", "Austin, TX"),
    ("Austin, MN", "Austin, MN"),
    ("cambridge", "Cambridge, MA"),
    ("paris", "Paris, France"),
    ("toronto", "Toronto, Canada"),
])
def test_the_best_place_comes_first(typed, first):
    assert search_places(typed)[0] == first


def test_short_or_unknown_text_suggests_nothing():
    assert search_places("b") == search_places("") == search_places("Brooklyn, New York jjjj") == []


def test_no_place_is_listed_twice():
    found = search_places("san")
    assert len(found) == len(set(found)) == 8


@pytest.mark.anyio
async def test_the_route_needs_a_sign_in():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        assert (await client.get("/places?q=brook")).status_code == 401
        app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
            id=uuid.uuid4(), email="sam@example.com", full_name="Sam Seeker",
            account_type=AccountType.APPLICANT, onboarding_completed=True)
        try:
            answer = await client.get("/places?q=brook")
        finally:
            app.dependency_overrides.pop(get_current_account)
    assert answer.json()[0] == "Brooklyn, NY"
