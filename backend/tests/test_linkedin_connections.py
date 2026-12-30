import asyncio
import datetime
import uuid
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError

from app.db import get_session
from app.deps import get_current_account, get_signed_in_applicant_id
from app.main import app
from app.queries import linkedin_connections as store
from app.queries.linkedin_connections import people_at
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import linkedin_import as imports
from app.services.connections import job_fit
from tests.test_saved_jobs import _seed_posting, student  # noqa: F401

pytestmark = pytest.mark.anyio

HEADER = "First Name,Last Name,URL,Email Address,Company,Position,Connected On"
NOTES = (
    "Notes:\n"
    '"When exporting your connection data, you may notice that some of the email addresses are missing."\n'
    "\n"
)


def export(*rows: str, notes: str = NOTES, bom: bool = False) -> bytes:
    return (notes + HEADER + "\n" + "".join(row + "\n" for row in rows)).encode("utf-8-sig" if bom else "utf-8")


ADA = 'Ada,Quill,https://www.linkedin.com/in/ada-quill,ada@example.com,"Lockheed Martin",Staff Engineer,05 Dec 2026'
BEN = "Ben,Thistle,https://www.linkedin.com/in/ben-thistle,,Lockheed Martin Aeronautics,Recruiter,01 Jan 2025"


def test_the_export_is_read_past_its_notes_and_without_emails():
    for bom in (False, True):
        rows = imports.parse(export(ADA, bom=bom))
        assert rows == [{
            "name": "Ada Quill", "profile_url": "https://www.linkedin.com/in/ada-quill",
            "company": "Lockheed Martin", "company_key": "lockheedmartin",
            "position": "Staff Engineer", "connected_on": datetime.date(2026, 12, 5),
        }]
        assert "example.com" not in str(rows)


def test_quoted_commas_missing_fields_and_nameless_rows():
    rows = imports.parse(export(
        '"Cy","Vale, PhD",,,"Acme, Inc.","Lead, Data",soon',
        "Dee,Moss,,,,,",
        ",,https://www.linkedin.com/in/gone,,,,01 Jan 2025",
    ))
    assert [(r["name"], r["company"], r["company_key"], r["position"], r["connected_on"]) for r in rows] == [
        ("Cy Vale, PhD", "Acme, Inc.", "acme", "Lead, Data", None),
        ("Dee Moss", "", "", "", None),
    ]


@pytest.mark.parametrize("url", [
    "http://www.linkedin.com/in/a",
    "https://linkedin.com.evil.test/in/a",
    "https://www.linkedin.com@evil.test/in/a",
    "https://www.linkedin.com:8443/in/a",
    "https://www.linkedin.com\\@evil.test/in/a",
    "javascript:alert(1)",
    "https://[bad",
    "https://www.linkedin.com/in/" + "a" * 600,
])
def test_only_a_linkedin_profile_address_is_kept(url):
    assert imports.parse(export(f"Eve,Stone,{url},,Acme,Dev,"))[0]["profile_url"] is None


def test_cell_text_is_kept_as_text_capped_and_without_control_characters():
    row = imports.parse(export(f'=HYPERLINK(1),<b>Fay</b>,,,"A\x00cme\nCo",{"p" * 900},'))[0]
    assert row["name"] == "=HYPERLINK(1) <b>Fay</b>"
    assert row["company"] == "A cme Co"
    assert len(row["position"]) == imports.MAX_POSITION


@pytest.mark.parametrize("data", [
    b"",
    b"PK\x03\x04\x14\x00\x00\x00\x08\x00\xff\xfe",
    b"name,email\nAda,ada@example.com\n",
    export(),
    export('Ada,"Quill'),
    export("Ada,Quill,,," + "x" * 200_000 + ",,"),
], ids=["empty", "zip", "other-csv", "no-rows", "cut-off", "huge-field"])
def test_a_file_that_is_not_the_export_is_refused(data):
    with pytest.raises(imports.BadFile) as refused:
        imports.parse(data)
    assert refused.value.status == 422


def test_size_and_row_limits(monkeypatch):
    with pytest.raises(imports.BadFile) as big:
        imports.parse(b"x" * (imports.MAX_BYTES + 1))
    assert big.value.status == 413
    monkeypatch.setattr(imports, "MAX_ROWS", 2)
    assert len(imports.parse(export(ADA, BEN))) == 2
    with pytest.raises(imports.BadFile) as long:
        imports.parse(export(ADA, BEN, ADA))
    assert long.value.status == 413


@pytest.mark.parametrize("filler", [b"\n", b",\n"])
def test_blank_lines_count_against_the_limit(monkeypatch, filler):
    monkeypatch.setattr(imports, "MAX_ROWS", 2)
    for data in (filler * 100 + export(ADA), export(ADA) + filler * 100):
        with pytest.raises(imports.BadFile) as long:
            imports.parse(data)
        assert long.value.status == 413


def test_the_refusal_says_not_to_resave_the_file():
    with pytest.raises(imports.BadFile, match="without opening and saving it in Excel"):
        imports.parse(b"name,email\n")


class FakeSession:
    def __init__(self) -> None:
        self.events: list[str] = []

    async def commit(self):
        self.events.append("commit")

    async def rollback(self):
        self.events.append("rollback")

    async def execute(self, *_):
        return self


@pytest.mark.parametrize(("wanted", "written", "same"), [
    ("Acme", "Acme, Inc.", True),
    ("Nestlé", "Nestle", True),
    ("ABC 商事", "ABC 商事", True),
    ("abc 商事", "ABC  商事", True),
    ("ABC 商事", "ABC 銀行", False),
    ("ABC", "ABC 銀行", False),
    ("ABC 商事", "ABC", False),
    ("Acme", "Acme Labs", False),
    ("!!!", "", False),
])
def test_a_name_with_other_letters_must_be_the_same_name(wanted, written, same):
    assert imports.same_company(wanted, written) is same


class SpellingsThenPeople:
    def __init__(self, spellings, people):
        self.answers = [SimpleNamespace(scalars=lambda: spellings), SimpleNamespace(all=lambda: people)]
        self.asked = []

    async def execute(self, statement):
        self.asked.append(statement.compile(dialect=postgresql.dialect()))
        return self.answers[len(self.asked) - 1]


@pytest.mark.parametrize(
    ("names", "expected"),
    [(["ABC 商事"], ["ABC 商事"]), (["ABC 商事", "ABC, Inc."], ["ABC 商事", "ABC"])],
)
async def test_people_at_reads_only_the_matching_spellings_and_a_few_people(names, expected):
    person = SimpleNamespace(name="Ada Quill", position="Dev")
    session = SpellingsThenPeople(["ABC 商事", "ABC", "ABC 銀行"], [(person, 30_000)])
    assert await people_at(session, uuid.uuid4(), *names) == ([(person, job_fit("Dev", ""))], 30_000)
    spellings, people = session.asked
    assert store.SPELLINGS_READ in spellings.params.values()
    assert expected in people.params.values()
    assert store.PEOPLE_READ in people.params.values()


async def test_people_at_asks_for_no_one_when_no_spelling_matches():
    session = SpellingsThenPeople(["ABC 銀行"], [])
    assert await people_at(session, uuid.uuid4(), "ABC 商事") == ([], 0)
    assert len(session.asked) == 1


@pytest.fixture
def fake_session():
    session = FakeSession()
    _as(uuid.uuid4())
    app.dependency_overrides[get_session] = lambda: session
    yield session
    app.dependency_overrides.pop(get_session, None)
    app.dependency_overrides.pop(get_current_account, None)


async def _put(data: bytes):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        return await _upload(client, data)


async def test_the_database_is_released_before_the_file_is_parsed(fake_session, monkeypatch):
    def parse(data):
        fake_session.events.append("parse")
        raise imports.BadFile("no")

    monkeypatch.setattr(imports, "parse", parse)
    assert (await _put(b"x")).status_code == 422
    assert fake_session.events == ["commit", "parse"]


class Violation(Exception):
    def __init__(self, constraint: str) -> None:
        self.constraint_name = constraint


def _conflict(constraint: str) -> IntegrityError:
    orig = Exception("violation")
    orig.__cause__ = Violation(constraint)
    return IntegrityError("insert", None, orig)


async def test_only_a_second_import_is_called_one(fake_session, monkeypatch):
    async def replace(*_):
        raise _conflict(raised)

    monkeypatch.setattr(store, "replace", replace)
    raised = "linkedin_connections_pkey"
    assert (await _put(export(ADA))).status_code == 409
    raised = "linkedin_connections_applicant_id_fkey"
    with pytest.raises(IntegrityError):
        await _put(export(ADA))


def _upload(client, data: bytes):
    return client.put("/connections/mine", files={"file": ("Connections.csv", data, "text/csv")})


def _as(applicant_id: uuid.UUID, kind: AccountType = AccountType.APPLICANT) -> None:
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id, account_type=kind, email="someone@example.com", full_name="Sam Seeker",
        onboarding_completed=True)


async def _other(database) -> uuid.UUID:
    other = uuid.uuid4()
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": other})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, 'o@example.com', 'Ola Other')"),
            {"id": other},
        )
        await s.commit()
    return other


async def test_import_replace_and_remove(student):  # noqa: F811
    client, _ = student
    empty = (await client.get("/connections/mine")).json()
    assert empty == {"count": 0, "imported_at": None}

    first = await _upload(client, export(ADA, BEN))
    assert first.status_code == 200
    assert first.json()["count"] == 2 and first.json()["imported_at"]

    broken = await _upload(client, b"not,the,export\n")
    assert broken.status_code == 422
    assert "Connections.csv" in broken.json()["detail"]
    assert (await client.get("/connections/mine")).json()["count"] == 2

    assert (await _upload(client, export(BEN))).json()["count"] == 1
    assert (await client.delete("/connections/mine")).status_code == 204
    assert (await client.get("/connections/mine")).json()["count"] == 0


async def test_an_oversized_upload_is_refused(student):  # noqa: F811
    client, _ = student
    assert (await _upload(client, b"x" * (imports.MAX_BYTES + 1))).status_code == 413


async def _known(client, applicant_id: uuid.UUID, company: str) -> dict:
    link = {"url": f"https://lockheedmartin.eightfold.ai/careers/job/{uuid.uuid4().int % 10**10}",
            "company": company, "title": "Software Engineer Intern", "track_only": True}
    job = (await client.post("/jobs/added-by-link", json=link)).json()["job_id"]
    app.dependency_overrides[get_signed_in_applicant_id] = lambda: applicant_id
    try:
        return (await client.get(f"/jobs/{job}/connections")).json()
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)


async def test_people_at_a_company_match_the_fold_and_not_a_near_name(student):  # noqa: F811
    client, me = student
    rows = [f"Gil{i},Reed,,,Acme LLC,Dev,0{i % 9 + 1} Mar 2025" for i in range(12)]
    await _upload(client, export(ADA, BEN, *rows))

    lockheed = await _known(client, me, "LOCKHEED MARTIN, Inc.")
    assert [p["name"] for p in lockheed["known"]] == ["Ada Quill"] and lockheed["known_total"] == 1

    acme = await _known(client, me, "Acme")
    assert len(acme["known"]) == 10 and acme["known_total"] == 12
    assert acme["known"][0]["connected_on"] == "2025-03-09"

    for near in ("Lockheed", "Acm", "Acme Labs"):
        assert (await _known(client, me, near))["known"] == []

    await _upload(client, export("Mei,Sato,,,ABC 商事,Dev,", "Ken,Ito,,,ABC 銀行,Dev,"))
    trading = await _known(client, me, "ABC 商事")
    assert [p["name"] for p in trading["known"]] == ["Mei Sato"] and trading["known_total"] == 1


@pytest.mark.parametrize(("position", "title", "kind"), [
    ("Senior Technical Recruiter", "Software Engineer Intern", "recruiter"),
    ("University Talent Partner", "Data Analyst", "recruiter"),
    ("Engineering Manager", "Software Engineer Intern", "hiring_team"),
    ("Director of Data Science", "Data Scientist", "hiring_team"),
    ("Co-Founder & CEO", "Marketing Intern", "hiring_team"),
    ("Founder's Associate", "Marketing Intern", "company"),
    ("Founder’s Office", "Marketing Intern", "company"),
    ("Software Engineer II", "Software Engineer Intern, Summer 2027", "peers"),
    ("Backend Developer", "Software Engineer", "peers"),
    ("Product Manager", "Product Manager Intern", "peers"),
    ("Group Product Manager", "Associate Product Manager", "hiring_team"),
    ("Account Executive", "Software Engineer", "company"),
    ("Strategic Sourcing Analyst", "Software Engineer", "company"),
    ("Product Manager", "Software Engineer", "company"),
    ("", "Software Engineer", "company"),
    ("Engineering Manager", "", "company"),
])
def test_how_a_known_person_relates_to_the_job(position, title, kind):
    fit = job_fit(position, title)
    assert fit.kind == kind
    assert bool(fit.why) is (kind != "company")


async def test_people_related_to_the_job_come_before_newer_ones(student):  # noqa: F811
    client, me = student
    rows = [f"Gil{i},Reed,,,Acme,Account Executive,0{i % 9 + 1} Mar 2026" for i in range(12)]
    await _upload(client, export(
        *rows, "Ann,Lee,,,Acme,Software Engineer,01 Jan 2020", "Bo,Diaz,,,Acme,Backend Developer,01 Jan 2021",
        "Cam,Fox,,,Acme,Engineering Manager,01 Jan 2019", "Dee,Orr,,,Acme,Technical Recruiter,01 Jan 2018"))

    acme = await _known(client, me, "Acme")

    assert [p["name"] for p in acme["known"]][:4] == ["Dee Orr", "Cam Fox", "Ann Lee", "Bo Diaz"]
    assert [p["kind"] for p in acme["known"]][:5] == ["recruiter", "hiring_team", "peers", "peers", "company"]
    assert len(acme["known"]) == 10 and acme["known_total"] == 16


def _returns(value):
    return lambda: value


async def test_only_the_importer_gets_known_people_on_a_job(student, database):  # noqa: F811
    client, me = student
    await _upload(client, export("Ada,Quill,,,Acme,Dev,"))
    job = await _seed_posting(database)
    other = await _other(database)
    seen = []
    try:
        for viewer in (me, other, None):
            app.dependency_overrides[get_signed_in_applicant_id] = _returns(viewer)
            found = (await client.get(f"/jobs/{job}/connections")).json()
            seen.append((len(found["known"]), found["known_total"]))
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)
    assert seen == [(1, 1), (0, 0), (0, 0)]


async def test_two_uploads_at_once_keep_one_whole_import(student, monkeypatch):  # noqa: F811
    client, _ = student
    both = asyncio.Barrier(2)
    remove = store.remove

    async def remove_then_wait(session, applicant_id):
        await remove(session, applicant_id)
        await both.wait()

    monkeypatch.setattr(store, "remove", remove_then_wait)
    answers = await asyncio.wait_for(
        asyncio.gather(_upload(client, export(ADA)), _upload(client, export(ADA, BEN))), 30)
    assert sorted(a.status_code for a in answers) == [200, 409]
    won = next(a for a in answers if a.status_code == 200).json()
    assert (await client.get("/connections/mine")).json()["count"] == won["count"]


async def test_no_applicant_reads_or_removes_anothers(student, database):  # noqa: F811
    client, me = student
    await _upload(client, export(ADA))
    _as(await _other(database))
    theirs = (await client.get("/connections/mine")).json()
    assert theirs == {"count": 0, "imported_at": None}
    assert (await client.delete("/connections/mine")).status_code == 204
    _as(me)
    assert (await client.get("/connections/mine")).json()["count"] == 1


async def test_only_a_signed_in_applicant(student):  # noqa: F811
    client, me = student
    _as(me, AccountType.COMPANY)
    for res in (await client.get("/connections/mine"), await client.delete("/connections/mine"),
                await _upload(client, export(ADA))):
        assert res.status_code == 403
    app.dependency_overrides.pop(get_current_account)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as anonymous:
        assert (await anonymous.get("/connections/mine")).status_code == 401


async def test_deleting_the_account_deletes_the_import(student, database):  # noqa: F811
    client, me = student
    await _upload(client, export(ADA))
    async with database() as s:
        await s.execute(text("DELETE FROM auth.users WHERE id = :id"), {"id": me})
        await s.commit()
        assert (await s.execute(text("SELECT count(*) FROM linkedin_connections"))).scalar_one() == 0
        assert (await s.execute(
            text("SELECT relrowsecurity FROM pg_class WHERE oid = 'public.linkedin_connections'::regclass")
        )).scalar_one() is True
