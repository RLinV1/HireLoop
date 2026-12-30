import datetime
import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql

from app.db import get_session
from app.deps import get_signed_in_applicant_id
from app.main import app
from app.queries import companies as queries
from app.queries.jobs.filters import JobFilters, matching
from app.routers import companies as route
from app.routers import connections as jobs_route
from app.services import connections as found
from app.services.connections import job_fit

OLD = datetime.datetime(2026, 1, 1, tzinfo=datetime.UTC)
NEW = datetime.datetime(2026, 2, 1, tzinfo=datetime.UTC)


def _row(name, jobs=1, newest=OLD, logo=None, domain=None):
    return (name, logo, domain, jobs, newest)


def test_spellings_that_fold_to_one_key_are_one_company_under_its_most_common_name():
    found_ = queries.directory([
        _row("ACME", 1, NEW),
        _row("Acme, Inc.", 3, OLD, domain="acme.com"),
        _row("Globex", 2, OLD),
    ])
    assert set(found_) == {"acme", "globex"}
    acme = found_["acme"]
    assert (acme.name, acme.open_jobs, acme.newest_posted_at) == ("Acme, Inc.", 4, NEW)
    assert acme.company_domain == "acme.com"
    assert sorted(acme.spellings) == ["ACME", "Acme, Inc."]


def test_a_name_with_no_key_is_left_out():
    assert queries.directory([_row("!!!"), _row(None)]) == {}


@pytest.mark.parametrize("name", ["\u042f\u043d\u0434\u0435\u043a\u0441 LLC", "\u0413\u0430\u0437\u043f\u0440\u043e\u043c LLC", "Inc.", "Co"])
def test_a_key_that_is_only_a_legal_ending_is_left_out(name):
    assert queries.directory([_row(name)]) == {}


def test_the_logo_is_the_one_most_of_its_postings_carry():
    acme = queries.directory([
        _row("Acme", 1, logo="https://x/old.png"),
        _row("Acme", 5, logo="https://x/new.png", domain="acme.com"),
        _row("Acme", 9),
    ])["acme"]
    assert (acme.logo_url, acme.company_domain) == ("https://x/new.png", "acme.com")


DIRECTORY = queries.directory([
    _row("Zeta", 1, NEW),
    _row("acme", 3, OLD),
    _row("Beta_Co 100%", 2, OLD),
])


@pytest.mark.parametrize(
    ("q", "sort", "names"),
    [
        (None, "jobs", ["acme", "Beta_Co 100%", "Zeta"]),
        (None, "name", ["acme", "Beta_Co 100%", "Zeta"]),
        (None, "newest", ["Zeta", "acme", "Beta_Co 100%"]),
        ("  ET ", "jobs", ["Beta_Co 100%", "Zeta"]),
        ("%", "jobs", ["Beta_Co 100%"]),
        ("_", "jobs", ["Beta_Co 100%"]),
        ("nothing", "jobs", []),
    ],
)
def test_the_directory_is_searched_and_sorted(q, sort, names):
    assert [c.name for c in queries.search(DIRECTORY, q, sort)] == names


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(route, "listed_directory", AsyncMock(return_value=DIRECTORY))
    app.dependency_overrides[get_session] = lambda: SimpleNamespace()
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: None
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_the_route_pages_the_companies(client):
    body = client.get("/companies", params={"page_size": 2, "page": 2}).json()
    assert body["total"] == 3
    assert [c["name"] for c in body["companies"]] == ["Zeta"]
    assert body["companies"][0]["key"] == "zeta"
    assert body["companies"][0]["open_jobs"] == 1
    assert "spellings" not in body["companies"][0]


@pytest.mark.parametrize(
    "params",
    [{"page_size": 101}, {"page_size": 0}, {"page": 0}, {"sort": "salary"}, {"q": "x" * 101}],
)
def test_the_route_refuses_what_is_out_of_bounds(client, params):
    assert client.get("/companies", params=params).status_code == 422


def test_one_company_or_404(client):
    assert client.get("/companies/acme").json()["name"] == "acme"
    assert client.get("/companies/nobody").status_code == 404
    assert client.get("/companies/Not%20A%20Key").status_code == 422
    assert client.get("/companies/nobody/connections").status_code == 404


def test_connections_are_recruiters_alumni_team_pages_and_posting_contacts(client, monkeypatch):
    job = uuid.uuid4()
    monkeypatch.setattr(route, "postings_of", AsyncMock(return_value=[
        (job, "Backend Engineer", "Recruiter: Jane Doe"),
        (uuid.uuid4(), "Designer", "Recruiter: Jane Doe\nHiring Manager: Sam Lee"),
    ]))
    monkeypatch.setattr(route, "schools_of", AsyncMock(return_value=["Stony Brook University"]))
    monkeypatch.setattr(route, "listed_directory", AsyncMock(return_value=queries.directory(
        [_row("Acme", domain="acme.com")])))
    monkeypatch.setattr(jobs_route, "people_at", AsyncMock(return_value=([], 0)))
    monkeypatch.setattr(jobs_route, "summary", AsyncMock(return_value=(0, None)))
    monkeypatch.setattr(jobs_route, "can_search", AsyncMock(return_value=False))
    monkeypatch.setattr(jobs_route, "saved_people", AsyncMock(return_value=None))

    signed_out = client.get("/companies/acme/connections").json()
    assert [link["kind"] for link in signed_out["searches"]] == ["recruiter", "company"]
    assert signed_out["schools"] == []
    route.schools_of.assert_not_awaited()

    app.dependency_overrides[get_signed_in_applicant_id] = lambda: uuid.uuid4()
    mine = client.get("/companies/acme/connections").json()
    assert [link["kind"] for link in mine["searches"]] == ["recruiter", "alumni", "company"]
    assert [(c["name"], c["job_title"]) for c in mine["contacts"]] == [
        ("Jane Doe", "Backend Engineer"), ("Sam Lee", "Designer")]
    assert mine["contacts"][0]["job_id"] == str(job)
    assert mine["title"] == ""


@pytest.mark.parametrize(("imported", "people", "can_import"), [(0, 0, True), (4, 0, False), (4, 1, False)])
def test_a_company_names_the_people_the_signed_in_applicant_knows(client, monkeypatch, imported, people, can_import):
    person = SimpleNamespace(name="Ada Quill", profile_url=None, position="Dev", connected_on=None)
    known = [(person, job_fit("Dev", ""))] * people
    monkeypatch.setattr(route, "listed_directory", AsyncMock(return_value=queries.directory(
        [_row("Acme", 2), _row("ACME, Inc.")])))
    monkeypatch.setattr(route, "postings_of", AsyncMock(return_value=[]))
    monkeypatch.setattr(route, "schools_of", AsyncMock(return_value=[]))
    people_at = AsyncMock(return_value=(known, people))
    monkeypatch.setattr(jobs_route, "people_at", people_at)
    monkeypatch.setattr(jobs_route, "summary", AsyncMock(return_value=(imported, None)))
    monkeypatch.setattr(jobs_route, "can_search", AsyncMock(return_value=False))
    monkeypatch.setattr(jobs_route, "saved_people", AsyncMock(return_value=None))

    signed_out = client.get("/companies/acme/connections").json()
    assert (signed_out["known"], signed_out["known_total"], signed_out["can_import"]) == ([], 0, False)
    people_at.assert_not_awaited()

    viewer = uuid.uuid4()
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: viewer
    mine = client.get("/companies/acme/connections").json()
    assert [person["name"] for person in mine["known"]] == ["Ada Quill"] * people
    assert (mine["known_total"], mine["can_import"]) == (people, can_import)
    assert people_at.await_args.args[1:] == (viewer, "ACME, Inc.", "Acme")
    assert people_at.await_args.kwargs == {"title": ""}


def test_company_contacts_are_capped():
    rows = [(uuid.uuid4(), "Engineer", f"person{i}@acme.com") for i in range(20)]
    assert len(found.contacts_across(rows)) == found.MAX_CONTACTS


@pytest.mark.parametrize("order", [1, -1])
def test_a_person_named_with_and_without_an_email_is_listed_once_with_it(order):
    rows = [
        (uuid.uuid4(), "Engineer", "Recruiter: Jane Doe"),
        (uuid.uuid4(), "Designer", "Please reach out to Jane Doe at jane@acme.com."),
        (uuid.uuid4(), "Analyst", "Send it to jane@acme.com."),
    ][::order]
    (contact,) = found.contacts_across(rows)
    assert (contact["name"], contact["email"], contact["job_title"]) == ("Jane Doe", "jane@acme.com", "Designer")


def test_company_contacts_are_read_from_a_few_postings():
    assert queries.POSTINGS_READ_FOR_CONTACTS == 20


def test_a_note_names_the_role_only_when_there_is_one():
    system, user = found.note_prompt("recruiter", "facts", company="Acme", title=None)
    assert "ROLE:" not in user["content"]
    assert "only when a ROLE line is given" in system["content"]
    assert "ROLE: Engineer" in found.note_prompt("recruiter", "f", company="Acme", title="Engineer")[1]["content"]


def test_the_recruiter_line_does_not_assume_an_application():
    (recruiter, *_) = found.search_links("Acme", None)
    assert recruiter.why == "A recruiter can tell you who is hiring and what they look for."


def test_the_company_filter_is_an_exact_match_on_its_spellings():
    def sql(filters):
        return [str(c.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
                for c in matching(filters)]

    assert sql(JobFilters()) == []
    (clause,) = sql(JobFilters(companies=("Acme", "ACME")))
    assert clause == "job_postings.company_name IN ('Acme', 'ACME')"
    (nobody,) = sql(JobFilters(companies=()))
    assert "IN" in nobody and "Acme" not in nobody


@pytest.mark.parametrize(
    ("texts", "expected"),
    [
        (
            ["Contact Jane Doe at jane.doe@acme.com.", "Contact Jane Doe at jdoe2@acme.com."],
            {("Jane Doe", "jane.doe@acme.com"), ("Jane Doe", "jdoe2@acme.com")},
        ),
        (
            ["Contact Jane Doe at jobs@acme.com.", "Contact Sam Lee at jobs@acme.com."],
            {("Jane Doe", "jobs@acme.com"), ("Sam Lee", "jobs@acme.com")},
        ),
        (
            ["Recruiter: Jane Doe", "Write to jane.doe@acme.com.", "Contact Jane Doe at jane.doe@acme.com."],
            {("Jane Doe", "jane.doe@acme.com")},
        ),
    ],
)
def test_contacts_merge_only_when_nothing_about_them_differs(texts, expected):
    rows = [(str(i), "Engineer", text) for i, text in enumerate(texts)]
    listed = found.contacts_across(rows)
    assert len(listed) == len(expected)
    assert {(c["name"], c["email"]) for c in listed} == expected
