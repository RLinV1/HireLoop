"""Where an applicant lives, as a form asks for it (services/engine_profile.py)."""

from app.services.engine_profile import home_place


def test_a_home_is_read_only_when_its_state_or_country_is_sure():
    """The engine's homePlace: a place it can't be sure of is nothing, so its questions stay the student's."""
    assert home_place("Stony Brook, NY") == {"city": "Stony Brook", "state": "NY", "country": "United States"}
    assert home_place("Columbus, Ohio, USA") == {"city": "Columbus", "state": "OH", "country": "United States"}
    assert home_place("London, UK") == {}
    assert home_place("USA") == {"country": "United States"}
