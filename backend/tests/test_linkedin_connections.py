import datetime
import uuid

import httpx
import pytest
from sqlalchemy import text

from app.deps import get_current_account, get_signed_in_applicant_id
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import linkedin_import as imports
from tests.test_saved_jobs import student  # noqa: F401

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
    assert empty == {"count": 0, "imported_at": None, "people": [], "total": 0}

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


async def test_people_at_a_company_match_the_fold_and_not_a_near_name(student):  # noqa: F811
    client, _ = student
    rows = [f"Gil{i},Reed,,,Acme LLC,Dev,0{i % 9 + 1} Mar 2025" for i in range(12)]
    await _upload(client, export(ADA, BEN, *rows))

    lockheed = (await client.get("/connections/mine", params={"company": "LOCKHEED MARTIN, Inc."})).json()
    assert [p["name"] for p in lockheed["people"]] == ["Ada Quill"]
    assert lockheed["total"] == 1 and lockheed["count"] == 14

    acme = (await client.get("/connections/mine", params={"company": "Acme"})).json()
    assert len(acme["people"]) == 10 and acme["total"] == 12
    assert acme["people"][0]["connected_on"] == "2025-03-09"

    for near in ("Lockheed", "Acm", "Acme Labs", "%", "!!!"):
        assert (await client.get("/connections/mine", params={"company": near})).json()["people"] == []


async def test_no_applicant_reads_or_removes_anothers(student, database):  # noqa: F811
    client, me = student
    await _upload(client, export(ADA))
    _as(await _other(database))
    theirs = (await client.get("/connections/mine", params={"company": "Lockheed Martin"})).json()
    assert theirs == {"count": 0, "imported_at": None, "people": [], "total": 0}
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


async def test_a_jobs_connections_name_the_people_you_know_there(student, database):  # noqa: F811
    client, me = student
    link = {"url": "https://lockheedmartin.eightfold.ai/careers/job/7123456", "company": "Lockheed Martin",
            "title": "Software Engineer Intern", "track_only": True}
    job = (await client.post("/jobs/added-by-link", json=link)).json()["job_id"]
    await _upload(client, export(ADA, BEN))
    try:
        app.dependency_overrides[get_signed_in_applicant_id] = lambda: me
        mine = (await client.get(f"/jobs/{job}/connections")).json()
        assert [p["name"] for p in mine["known"]] == ["Ada Quill"] and mine["known_total"] == 1
    finally:
        app.dependency_overrides.pop(get_signed_in_applicant_id, None)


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
