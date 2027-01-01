import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.dialects.postgresql import asyncpg

from app.main import app
from app.queries.jobs.filters import CITY_TRAILER, JobFilters, matching
from app.services.near_city import cities_near
from tests.test_jobs import no_database  # noqa: F401


def test_a_radius_holds_the_cities_inside_it():
    near = cities_near("New York, NY", 50)
    for inside in ("New York, NY", "Brooklyn, NY", "Jersey City, NJ", "Newark, NJ", "Stamford, CT"):
        assert inside in near, inside
    for outside in ("Philadelphia, PA", "Boston, MA", "Albany, NY", "Buffalo, NY"):
        assert outside not in near, outside


def test_a_wider_radius_reaches_further():
    assert "Philadelphia, PA" in cities_near("New York, NY", 100)
    wide = cities_near("New York, NY", 200)
    assert {"Boston, MA", "Albany, NY", "Philadelphia, PA"} <= set(wide)
    assert "Buffalo, NY" not in wide


def test_small_suburbs_are_measured_too():
    near = cities_near("New York, NY", 50)
    assert {"Basking Ridge, NJ", "Tarrytown, NY", "Armonk, NY"} <= set(near)


def test_new_york_is_found_under_both_its_names():
    assert "New York City, NY" in cities_near("Newark, NJ", 25)
    assert "New York City, NY" not in cities_near("Austin, TX", 50)


@pytest.mark.parametrize(
    ("written", "read"),
    [
        ("Rochester, NY, US, 14623", "Rochester, NY"),
        ("Saratoga, NY #0066", "Saratoga, NY"),
        ("Newark, NJ, US, 07102; Austin, TX 78701", "Newark, NJ; Austin, TX"),
        ("New York, NY; Boston, MA", "New York, NY; Boston, MA"),
        ("Lakewood, New York", "Lakewood, New York"),
        ("Remote, USA", "Remote, USA"),
    ],
)
def test_what_follows_a_city_and_state_is_left_out(written, read):
    assert re.sub(CITY_TRAILER.replace(r"\M", r"\b"), r"\1", written) == read


def test_a_town_the_list_lacks_is_only_itself():
    assert cities_near("Smallville, KS", 50) == ("Smallville, KS",)


def sql(filters: JobFilters) -> str:
    return " ".join(
        str(c.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
        for c in matching(filters)
    )


def test_near_matches_any_of_the_cities_or_a_job_that_names_only_the_state():
    said = sql(JobFilters(near=("New York, NY",), miles=25))
    assert "regexp_replace(" in said and "'; ') &&" in said
    assert "'Jersey City, NJ'" in said
    assert "job_locations.state = 'US-NY'" in said
    assert "US-NJ" not in said
    assert "work_style = 'remote'" in said


def test_postgres_compares_text_arrays_with_text_arrays():
    clause = matching(JobFilters(near=("New York, NY",), miles=25))[0]
    assert "::TEXT[]" in str(clause.compile(dialect=asyncpg.dialect()))


def test_a_posting_whose_location_was_not_rewritten_is_read_as_it_stands():
    assert "coalesce(job_postings.location_label, job_postings.location_raw" in sql(
        JobFilters(near=("New York, NY",))
    )


def test_near_and_a_place_are_one_location_filter():
    clauses = matching(JobFilters(near=("New York, NY",), places=["US-CA"]))
    assert len(clauses) == 1
    assert "US-CA" in sql(JobFilters(near=("New York, NY",), places=["US-CA"]))


@pytest.mark.parametrize(
    ("query", "status"),
    [
        ("near=New+York,+NY&miles=50", 200),
        ("near=New+York,+NY", 200),
        ("near=New+York&miles=50", 422),
        ("near=New+York,+NY&miles=201", 422),
        ("near=New+York,+NY&miles=0", 200),
        ("near=New+York,+NY&miles=-1", 422),
        ("near=New+York,+NY&" * 11, 422),
    ],
)
def test_the_route_takes_a_city_and_miles(no_database, monkeypatch, query, status):  # noqa: F811
    asked = []

    async def count(db, filters):
        asked.append((filters.near, filters.miles))
        return 3

    monkeypatch.setattr("app.routers.jobs.fetch_count", count)
    assert TestClient(app).get(f"/jobs/count?{query}").status_code == status
    if status == 200:
        assert asked[0][0] == ["New York, NY"]


def test_several_cities_are_any_of_them():
    said = sql(JobFilters(near=("Boston, MA", "Austin, TX"), miles=10))
    assert "'Cambridge, MA'" in said and "'Austin, TX'" in said
    assert "US-MA" in said and "US-TX" in said


def test_city_only_is_the_city_alone():
    assert cities_near("Boston, MA", 0) == ("Boston, MA",)
