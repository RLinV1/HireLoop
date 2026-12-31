import asyncio
import itertools

import pytest

from app.services.document_names import numbered
from tests import test_built_resumes
from tests.test_sent_resumes import FakeStorage

student = test_built_resumes.student

PDF = b"%PDF-1.4 made up"


@pytest.mark.parametrize(
    "name, taken, expected",
    [
        ("Resume.pdf", [], "Resume.pdf"),
        ("Resume.pdf", ["Other.pdf"], "Resume.pdf"),
        ("Resume.pdf", ["Resume.pdf"], "Resume_2.pdf"),
        ("Resume.pdf", ["Resume.pdf", "Resume_2.pdf"], "Resume_3.pdf"),
        ("Resume.pdf", ["Resume.pdf", "Resume_3.pdf"], "Resume_2.pdf"),
        ("resume.PDF", ["Resume.pdf"], "resume_2.PDF"),
        ("Resume_2.pdf", ["Resume_2.pdf"], "Resume_3.pdf"),
        ("Resume_2.pdf", ["Resume.pdf"], "Resume_2.pdf"),
        ("Resume_2026.pdf", ["Resume_2026.pdf"], "Resume_2026_2.pdf"),
        ("Resume_9.pdf", ["Resume_9.pdf"], "Resume_10.pdf"),
        ("Resume", ["Resume"], "Resume_2"),
        ("Resume.docx", ["Resume.pdf"], "Resume.docx"),
        ("my.resume.v2.pdf", ["my.resume.v2.pdf"], "my.resume.v2_2.pdf"),
        ("Re\u0301sume\u0301.pdf", ["R\u00e9sum\u00e9.pdf"], "Re\u0301sume\u0301_2.pdf"),
        (".pdf", [".pdf"], ".pdf_2"),
        ("_2.pdf", ["_2.pdf"], "_2_2.pdf"),
    ],
)
def test_a_taken_file_name_gets_the_next_number(name, taken, expected):
    assert numbered(name, taken, limit=255, file=True) == expected


def test_a_document_name_with_a_dot_is_numbered_at_its_end():
    assert numbered("Engineer at Booking.com", ["Engineer at Booking.com"], limit=80) == "Engineer at Booking.com_2"


def test_a_long_name_is_cut_to_fit_its_number_and_extension():
    name = "a" * 251 + ".pdf"
    second = numbered(name, [name], limit=255, file=True)
    assert second == "a" * 249 + "_2.pdf"
    assert numbered(name, [name, second], limit=255, file=True) == "a" * 249 + "_3.pdf"


@pytest.fixture
def storage(monkeypatch):
    fake = FakeStorage()

    class Client:
        storage = fake

    for module in ("resumes", "cover_letters", "documents"):
        monkeypatch.setattr(f"app.routers.{module}.get_supabase", lambda: Client())
    texts = itertools.count()

    async def read(contents, ext):
        return f"resume number {next(texts)}"

    monkeypatch.setattr("app.routers.resumes._extract", read)
    return fake


async def _resume(client, me, name="Resume.pdf"):
    return await client.post(f"{me}/resumes", files={"file": (name, PDF, "application/pdf")})


async def _letter(client, me, words, name="Letter.txt"):
    return await client.post(f"{me}/letters/upload", files={"file": (name, words.encode(), "text/plain")})


@pytest.mark.anyio
async def test_resumes_uploaded_under_one_name_are_numbered(student, storage):
    client, me = student
    made = [(await _resume(client, me)).json()["original_filename"] for _ in range(3)]
    assert made == ["Resume.pdf", "Resume_2.pdf", "Resume_3.pdf"]


@pytest.mark.anyio
async def test_resumes_uploaded_at_once_never_share_a_name(student, storage):
    client, me = student
    answers = await asyncio.gather(*(_resume(client, me) for _ in range(4)))
    assert sorted(r.json()["original_filename"] for r in answers) == [
        "Resume.pdf", "Resume_2.pdf", "Resume_3.pdf", "Resume_4.pdf"]


@pytest.mark.anyio
async def test_the_same_resume_again_is_still_refused(student, storage, monkeypatch):
    async def read(contents, ext):
        return "the same words"

    monkeypatch.setattr("app.routers.resumes._extract", read)
    client, me = student
    assert (await _resume(client, me)).status_code == 200
    again = await _resume(client, me)
    assert (again.status_code, again.json()["detail"]["name"]) == (409, "Resume.pdf")


@pytest.mark.anyio
async def test_a_replaced_resume_keeps_its_own_name_and_avoids_others(student, storage):
    client, me = student
    first = (await _resume(client, me)).json()["id"]
    await _resume(client, me, "Other.pdf")

    async def replace(name):
        res = await client.put(f"{me}/resumes/{first}", files={"file": (name, PDF, "application/pdf")})
        return res.json()["original_filename"]

    assert await replace("Resume.pdf") == "Resume.pdf"
    assert await replace("Other.pdf") == "Other_2.pdf"


@pytest.mark.anyio
async def test_letters_under_one_name_are_numbered(student, storage):
    client, me = student
    made = [(await _letter(client, me, f"Dear team {i}")).json()["name"] for i in range(2)]
    typed = [(await client.post(f"{me}/letters", json={"name": "letter", "text": "Hi"})).json()["name"]
             for _ in range(2)]
    assert made + typed == ["Letter", "Letter_2", "letter_3", "letter_4"]


@pytest.mark.anyio
async def test_a_transcript_avoids_other_documents_but_not_itself(student, storage):
    client, me = student
    await _resume(client, me, "Scan.pdf")

    async def put():
        res = await client.put(f"{me}/documents/transcript", files={"file": ("Scan.pdf", PDF, "application/pdf")})
        return res.json()["original_filename"]

    assert [await put(), await put()] == ["Scan_2.pdf", "Scan_2.pdf"]


@pytest.mark.anyio
async def test_another_applicants_names_do_not_count(student, storage, database):
    client, me = student
    await _resume(client, me)
    async with database() as session:
        other = await test_built_resumes._seed_applicant(session)
    test_built_resumes._sign_in(other)
    assert (await _resume(client, f"/applicants/{other}")).json()["original_filename"] == "Resume.pdf"


@pytest.mark.anyio
async def test_built_resumes_under_one_name_are_numbered(student):
    client, me = student
    made = []
    for _ in range(3):
        res = await client.post(f"{me}/built-resumes", json={"name": "General SWE", "allow_duplicate": True})
        made.append(res.json()["name"])
    assert made == ["General SWE", "General SWE_2", "General SWE_3"]


@pytest.mark.anyio
async def test_resumes_generated_at_once_with_no_name_never_share_one(student):
    client, me = student
    answers = await asyncio.gather(*(
        client.post(f"{me}/built-resumes", json={"allow_duplicate": True}) for _ in range(3)))
    assert sorted(r.json()["name"] for r in answers) == ["Resume #1", "Resume #2", "Resume #3"]
