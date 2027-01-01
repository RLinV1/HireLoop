"""
The cover-letter library (routers/cover_letters.py, docs/cover_letters.md) and
the extension's letter routes (routers/autofill.py), against real Postgres
with Storage faked at the router's `get_supabase` and ScriptedLLM as the model.
"""

import io
import json
import uuid
import zipfile

import pytest
from docx import Document
from sqlalchemy import text
from workit_scout.testing import ScriptedLLM

from app.config import get_settings
from app.services import cover_letters as letters
from tests import fake_models, test_built_resumes
from tests.test_sent_resumes import FakeStorage

student = test_built_resumes.student

pytestmark = pytest.mark.anyio

LETTER = "Dear Hiring Team,\n\nI built a billing service at Acme.\n\nSincerely,\nSam Seeker"
PDF = b"%PDF-1.4 a cover letter with no text layer"


class Bucket(FakeStorage):
    def download(self, path):
        return self.files[path]


@pytest.fixture
def storage(monkeypatch):
    fake = Bucket()

    class Client:
        storage = fake

    for module in ("cover_letters",):
        monkeypatch.setattr(f"app.routers.{module}.get_supabase", lambda: Client())
    return fake


@pytest.fixture
def use_model():
    def install(*scripts) -> ScriptedLLM:
        fake = ScriptedLLM(*scripts)
        fake_models.use(fake)
        return fake

    yield install
    fake_models.clear()


def _docx(*lines: str) -> bytes:
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    out = io.BytesIO()
    doc.save(out)
    return out.getvalue()


def _txt(body: str = LETTER):
    return {"file": ("letter.txt", body.encode(), "text/plain")}


async def _seed_job(database, **extra) -> str:
    async with database() as session:
        job = await session.scalar(text(
            "INSERT INTO job_postings (id, title, status, company_name, apply_url, description, experience_level)"
            " VALUES (gen_random_uuid(), :title, 'published', :company, :url, :description, 'new_grad') RETURNING id"
        ), {"title": "Backend Intern", "company": "Initech", "url": f"https://boards.greenhouse.io/initech/jobs/{uuid.uuid4()}",
            "description": "We build payment systems.", **extra})
        await session.commit()
    return str(job)


async def test_a_typed_letter_is_listed_edited_made_default_and_deleted(student):
    client, me = student
    made = await client.post(f"{me}/letters", json={"name": "General", "text": LETTER})
    assert made.status_code == 201, made.text
    letter = made.json()
    assert (letter["source"], letter["status"], letter["edited"], letter["has_file"]) == ("own", "ready", False, False)
    assert letter["job"] is None and letter["is_default"] is False

    edited = (await client.patch(f"{me}/letters/{letter['id']}", json={"text": LETTER + "\nP.S. Hi", "name": "Main"})).json()
    assert edited["edited"] is True and edited["name"] == "Main" and edited["text"].endswith("Hi")

    other = (await client.post(f"{me}/letters", json={"name": "Other", "text": "Hello"})).json()
    await client.patch(f"{me}/letters/{letter['id']}", json={"is_default": True})
    flipped = (await client.patch(f"{me}/letters/{other['id']}", json={"is_default": True})).json()
    assert flipped["is_default"] is True
    listed = (await client.get(f"{me}/letters")).json()
    assert {x["name"]: x["is_default"] for x in listed} == {"Main": False, "Other": True}
    assert listed[0]["name"] == "Other"  # last changed first

    assert (await client.delete(f"{me}/letters/{letter['id']}")).status_code == 204
    assert (await client.get(f"{me}/letters/{letter['id']}")).status_code == 404


async def test_another_applicants_letter_is_not_reachable(student, database):
    client, me = student
    letter = (await client.post(f"{me}/letters", json={"name": "Mine", "text": "Hi"})).json()
    assert (await client.get(f"/applicants/{uuid.uuid4()}/letters")).status_code == 403
    async with database() as session:
        stranger = await test_built_resumes._seed_applicant(session)
        await session.execute(text("UPDATE cover_letters SET applicant_id = :a WHERE id = :id"),
                              {"a": stranger, "id": letter["id"]})
        await session.commit()
    assert (await client.get(f"{me}/letters/{letter['id']}")).status_code == 404
    assert (await client.delete(f"{me}/letters/{letter['id']}")).status_code == 404


async def test_a_typed_letter_can_name_a_job(student, database):
    client, me = student
    job = await _seed_job(database)
    made = (await client.post(f"{me}/letters", json={"name": "Initech", "text": "Hi", "job_id": job})).json()
    assert (made["company"], made["title"]) == ("Initech", "Backend Intern")
    assert made["job"]["id"] == job and made["job"]["url"].startswith("https://boards.greenhouse.io/initech")
    assert (await client.post(f"{me}/letters", json={"name": "x", "text": "Hi", "job_id": str(uuid.uuid4())})).status_code == 404
    unlinked = (await client.patch(f"{me}/letters/{made['id']}", json={"job_id": None})).json()
    assert unlinked["job_id"] is None and unlinked["job"] is None


async def test_uploads_keep_the_file_read_the_text_and_refuse_a_twin(student, storage):
    client, me = student
    made = await client.post(f"{me}/letters/upload", files=_txt(), data={"name": "My letter"})
    assert made.status_code == 201, made.text
    letter = made.json()
    assert (letter["name"], letter["source"], letter["has_file"], letter["filename"]) == (
        "My letter", "upload", True, "letter.txt")
    assert letter["text"] == LETTER
    [path] = storage.files
    assert path.startswith(me.removeprefix("/applicants/") + "/cover-letters/") and path.endswith(".txt")

    twice = await client.post(f"{me}/letters/upload", files={"file": ("again.txt", b"Dear Hiring Team,  I built a billing service at Acme. Sincerely, Sam Seeker", "text/plain")})
    assert twice.status_code == 409
    assert twice.json()["detail"]["letter_id"] == letter["id"]
    assert len(storage.files) == 1  # a refused twin leaves no file behind

    docx = await client.post(f"{me}/letters/upload", files={"file": ("Letter.docx", _docx("Dear team", "I like payments"), "application/octet-stream")})
    assert docx.status_code == 201 and docx.json()["name"] == "Letter"
    assert "I like payments" in docx.json()["text"]

    bad = await client.post(f"{me}/letters/upload", files={"file": ("x.exe", b"MZ\x00\x01", "application/octet-stream")})
    assert bad.status_code == 400
    big = await client.post(f"{me}/letters/upload", files={"file": ("big.pdf", b"%PDF" + b"0" * (5 * 1024 * 1024), "application/pdf")})
    assert big.status_code == 413


async def test_a_pdf_without_text_still_refuses_the_same_file_twice(student, storage):
    client, me = student
    first = await client.post(f"{me}/letters/upload", files={"file": ("a.pdf", PDF, "application/pdf")})
    assert first.status_code == 201 and first.json()["text"] == ""
    assert (await client.post(f"{me}/letters/upload", files={"file": ("b.pdf", PDF, "application/pdf")})).status_code == 409


async def test_a_21st_upload_is_refused(student, storage):
    client, me = student
    for n in range(letters.MAX_UPLOADS):
        res = await client.post(f"{me}/letters/upload", files=_txt(f"Letter number {n}"))
        assert res.status_code == 201, res.text
    res = await client.post(f"{me}/letters/upload", files=_txt("One too many"))
    assert res.status_code == 409 and "20" in res.json()["detail"]
    assert len(storage.files) == letters.MAX_UPLOADS
    # Typed letters are not uploads, so they still fit.
    assert (await client.post(f"{me}/letters", json={"name": "Typed", "text": "Hi"})).status_code == 201


async def test_deleting_an_upload_removes_its_file(student, storage):
    client, me = student
    letter = (await client.post(f"{me}/letters/upload", files=_txt())).json()
    [path] = storage.files
    assert (await client.delete(f"{me}/letters/{letter['id']}")).status_code == 204
    assert storage.removed == [path]


async def test_downloads_come_as_txt_docx_pdf_and_the_original(student, storage, monkeypatch):
    client, me = student
    letter = (await client.post(f"{me}/letters/upload", files=_txt(), data={"name": "My letter"})).json()
    base = f"{me}/letters/{letter['id']}/download"

    txt = await client.get(base, params={"format": "txt"})
    assert txt.status_code == 200 and txt.text.strip() == LETTER
    assert 'filename="My letter.txt"' in txt.headers["content-disposition"]

    docx = await client.get(base, params={"format": "docx"})
    assert docx.status_code == 200 and zipfile.is_zipfile(io.BytesIO(docx.content))
    assert Document(io.BytesIO(docx.content)).paragraphs[0].text == "Dear Hiring Team,"
    assert 'filename="My letter.docx"' in docx.headers["content-disposition"]

    original = await client.get(base, params={"format": "original"})
    assert original.content == LETTER.encode() and 'filename="My letter.txt"' in original.headers["content-disposition"]

    monkeypatch.setattr("app.services.cover_letters.compile_document", lambda tex, **_: type("R", (), {"pdf": b"%PDF-made", "page_count": 1})())
    pdf = await client.get(base, params={"format": "pdf"})
    assert pdf.content == b"%PDF-made" and pdf.headers["content-type"] == "application/pdf"

    typed = (await client.post(f"{me}/letters", json={"name": "Typed", "text": "Hi"})).json()
    assert (await client.get(f"{me}/letters/{typed['id']}/download", params={"format": "original"})).status_code == 404
    assert (await client.get(base, params={"format": "zip"})).status_code == 422


async def test_pdf_is_a_clear_501_without_tectonic(student, monkeypatch):
    from app.services.resume_render import TectonicUnavailable

    def missing(*_a, **_k):
        raise TectonicUnavailable("no tectonic binary")

    monkeypatch.setattr("app.services.cover_letters.compile_document", missing)
    client, me = student
    letter = (await client.post(f"{me}/letters", json={"name": "Typed", "text": "Hi"})).json()
    res = await client.get(f"{me}/letters/{letter['id']}/download", params={"format": "pdf"})
    assert res.status_code == 501 and "PDF is not available" in res.json()["detail"]
    assert (await client.get(f"{me}/letters/{letter['id']}/download", params={"format": "txt"})).status_code == 200


async def _fill_bank(client, me) -> None:
    res = await client.post(f"{me}/bank/entries", json={
        "section": "experience", "title": "Software Intern", "organization": "Acme",
        "start_month": "2025-06", "end_kind": "present", "bullets": ["Built a billing service"],
    })
    assert res.status_code == 201, res.text


async def test_the_local_model_writes_a_letter_from_the_bank_and_the_posting(student, database, use_model):
    client, me = student
    await _fill_bank(client, me)
    job = await _seed_job(database)
    fake = use_model(json.dumps({"letter": "Dear team,\n\nAt Acme I built a billing service.\n\nSincerely,\n[name]", "missing": []}))

    res = await client.post(f"{me}/letters/generate", json={"job_id": job, "writer": "local", "notes": "Keep it warm"})

    assert res.status_code == 200, res.text
    letter = res.json()
    assert (letter["source"], letter["status"], letter["job_id"]) == ("ollama", "ready", job)
    assert letter["name"] == "Cover letter: Backend Intern at Initech"
    assert "billing service" in letter["text"] and "Sam Seeker" in letter["text"]  # [name] put back
    assert letter["text"].startswith("Sam Seeker\n") and letter["text"].count("Dear Hiring Manager,") == 1
    assert letter["text"].endswith("Sincerely,\nSam Seeker") and "Dear team" not in letter["text"]
    assert len(fake.prompts) == 2 and "too short" in fake.prompts[1][-1]["content"]  # a short body is asked again
    sent = "\n".join(m["content"] for m in fake.prompts[0])
    assert "Built a billing service" in sent and "We build payment systems." in sent and "Keep it warm" in sent
    assert "Sam Seeker" not in sent
    assert len((await client.get(f"{me}/letters")).json()) == 1


async def test_a_full_length_letter_is_not_asked_for_again(student, use_model):
    client, me = student
    await _fill_bank(client, me)
    body = "\n\n".join(" ".join(["At Acme I built and ran a billing service for our customers."] * 7) for _ in range(4))
    fake = use_model(json.dumps({"letter": body, "missing": []}))
    res = await client.post(f"{me}/letters/generate", json={"posting": "Build things", "company": "Hooli", "writer": "local"})
    assert res.status_code == 200, res.text
    assert len(fake.prompts) == 1 and "Hiring Manager\nHooli" in res.json()["text"]


async def test_claims_are_asked_out_once_reported_on_read_and_cleared_by_an_edit(student, use_model):
    client, me = student
    await _fill_bank(client, me)
    body = "\n\n".join(" ".join(["At Acme I built a billing service for five thousand weekly users."] * 6) for _ in range(4))
    fake = use_model(json.dumps({"letter": body, "missing": []}), json.dumps({"letter": body, "missing": []}))

    made = (await client.post(f"{me}/letters/generate", json={"posting": "x", "writer": "local"})).json()

    assert len(fake.prompts) == 2 and '"five thousand"' in fake.prompts[1][-1]["content"]
    assert [c["text"] for c in made["claims"]] == ["five thousand"]
    assert (await client.get(f"{me}/letters/{made['id']}")).json()["claims"] == made["claims"]
    fixed = made["text"].replace(" for five thousand weekly users", "")
    assert (await client.patch(f"{me}/letters/{made['id']}", json={"text": fixed})).json()["claims"] == []


async def test_a_word_limit_shapes_the_prompt_and_a_letter_over_it_is_asked_again(student, use_model):
    client, me = student
    await _fill_bank(client, me)
    body = "\n\n".join(" ".join(["At Acme I built and ran a billing service for our customers."] * 7) for _ in range(4))
    fake = use_model(json.dumps({"letter": body, "missing": []}))  # about 280 words
    res = await client.post(f"{me}/letters/generate", json={"posting": "x", "writer": "local", "max_words": 150})
    assert res.status_code == 200, res.text
    assert "never go over 150 words" in fake.prompts[0][0]["content"]
    assert len(fake.prompts) == 2 and "too long" in fake.prompts[1][-1]["content"]
    for bad in (50, 900, "lots"):
        no = await client.post(f"{me}/letters/generate", json={"posting": "x", "writer": "local", "max_words": bad})
        assert no.status_code == 422


async def test_a_posting_text_alone_is_enough_and_nothing_is_not(student, use_model):
    client, me = student
    use_model(json.dumps({"letter": "Dear team, hello.", "missing": []}))
    assert (await client.post(f"{me}/letters/generate", json={"writer": "local"})).status_code == 422
    ok = await client.post(f"{me}/letters/generate", json={"posting": "Build things", "company": "Hooli", "title": "SWE", "writer": "local"})
    assert ok.status_code == 200 and ok.json()["company"] == "Hooli"


async def test_the_base_letter_is_the_starting_point(student, use_model):
    client, me = student
    base = (await client.post(f"{me}/letters", json={"name": "Base", "text": "Plainspoken and brief."})).json()
    fake = use_model(json.dumps({"letter": "Dear team, hi.", "missing": []}))
    res = await client.post(f"{me}/letters/generate", json={"posting": "x", "base_letter_id": base["id"], "writer": "local"})
    assert res.status_code == 200
    assert "Plainspoken and brief." in "\n".join(m["content"] for m in fake.prompts[0])
    missing = await client.post(f"{me}/letters/generate", json={"posting": "x", "base_letter_id": str(uuid.uuid4()), "writer": "local"})
    assert missing.status_code == 404


async def test_a_down_model_keeps_no_letter_and_costs_no_use(student, database):
    client, me = student  # the suite's default model is unreachable
    res = await client.post(f"{me}/letters/generate", json={"posting": "Build things", "writer": "local"})
    assert res.status_code == 502
    assert (await client.get(f"{me}/letters")).json() == []
    async with database() as session:
        assert await session.scalar(text("SELECT count(*) FROM ai_usage_counters")) == 0


async def test_the_daily_cap_stops_a_local_letter(student, monkeypatch, use_model):
    monkeypatch.setenv("AI_COVER_LETTER_CAP", "1")
    get_settings.cache_clear()
    try:
        client, me = student
        use_model(json.dumps({"letter": "Dear team, hi.", "missing": []}),
                  json.dumps({"letter": "Dear team, again.", "missing": []}))
        body = {"posting": "x", "writer": "local"}
        assert (await client.post(f"{me}/letters/generate", json=body)).status_code == 200
        again = await client.post(f"{me}/letters/generate", json=body)
        assert again.status_code == 429
        assert len((await client.get(f"{me}/letters")).json()) == 1
    finally:
        get_settings.cache_clear()


async def test_a_model_that_writes_nothing_is_a_502(student, use_model):
    client, me = student
    use_model(json.dumps({"letter": "  ", "missing": ["your degree"]}))
    res = await client.post(f"{me}/letters/generate", json={"posting": "x", "writer": "local"})
    assert res.status_code == 502 and "your degree" in res.json()["detail"]


async def test_the_claude_writer_leaves_a_request_and_a_pending_letter(student, database):
    client, me = student
    job = await _seed_job(database)
    res = await client.post(f"{me}/letters/generate", json={"job_id": job, "writer": "claude"})
    assert res.status_code == 200, res.text
    letter = res.json()
    assert (letter["source"], letter["status"], letter["text"]) == ("claude", "pending", "")
    async with database() as session:
        row = (await session.execute(text(
            "SELECT questions, wants_cover_letter, posting, page_url, answered_at FROM claude_requests"))).one()
    assert row.questions == [] and row.wants_cover_letter and row.posting == "We build payment systems."
    assert row.page_url.startswith("https://boards.greenhouse.io/initech") and row.answered_at is None
    # Not finished: no download, no edit, no default.
    assert (await client.get(f"{me}/letters/{letter['id']}/download", params={"format": "txt"})).status_code == 409
    assert (await client.patch(f"{me}/letters/{letter['id']}", json={"is_default": True})).status_code == 409
    # Deleting it takes the request, so Claude cannot make a ghost.
    assert (await client.delete(f"{me}/letters/{letter['id']}")).status_code == 204
    async with database() as session:
        assert await session.scalar(text("SELECT count(*) FROM claude_requests")) == 0


async def test_the_users_writer_setting_picks_who_writes(student):
    client, me = student
    assert (await client.patch(f"{me}/ai", json={"writer": "claude"})).status_code == 204
    res = await client.post(f"{me}/letters/generate", json={"posting": "Build things"})
    assert res.json()["status"] == "pending"


@pytest.mark.parametrize("body", [{}, {"writer": "local"}])
async def test_on_the_live_site_the_applicant_s_own_ai_writes(student, monkeypatch, body):
    client, me = student
    monkeypatch.setattr(get_settings(), "hireloop_hosted", True)
    assert (await client.get(f"{me}/ai")).json()["writer"] == "claude"
    res = await client.post(f"{me}/letters/generate", json={"posting": "Build things", **body})
    assert res.status_code == 200 and res.json()["status"] == "pending", res.text


async def test_a_pending_letter_whose_request_was_taken_back_shows_failed(student, database):
    client, me = student
    letter = (await client.post(f"{me}/letters/generate", json={"posting": "x", "writer": "claude"})).json()
    async with database() as session:
        await session.execute(text("DELETE FROM claude_requests"))
        await session.commit()
    got = (await client.get(f"{me}/letters/{letter['id']}")).json()
    assert got["status"] == "failed" and got["error"]


# --- The extension's routes ------------------------------------------------------


async def test_the_extension_finds_the_job_letter_then_the_default(student, database):
    client, me = student
    empty = (await client.get("/autofill/cover-letter", params={"page_url": "https://x.test/a"})).json()
    assert empty == {"letter": None, "match": None}

    job = await _seed_job(database)
    general = (await client.post(f"{me}/letters", json={"name": "General", "text": "General letter"})).json()
    await client.patch(f"{me}/letters/{general['id']}", json={"is_default": True})
    for_job = (await client.post(f"{me}/letters", json={"name": "Initech", "text": "Initech letter", "job_id": job})).json()
    by_page = (await client.post(f"{me}/letters", json={"name": "Page", "text": "Page letter"})).json()
    by_name = (await client.post(f"{me}/letters", json={"name": "Named", "text": "Named letter", "company": "Hooli", "title": "SWE Intern"})).json()
    async with database() as session:
        await session.execute(text("UPDATE cover_letters SET page_url = 'https://jobs.test/p/1' WHERE id = :id"), {"id": by_page["id"]})
        await session.commit()

    found = (await client.get("/autofill/cover-letter", params={"job_id": job})).json()
    assert (found["match"], found["letter"]["id"]) == ("job", for_job["id"])
    found = (await client.get("/autofill/cover-letter", params={"page_url": "https://jobs.test/p/1"})).json()
    assert (found["match"], found["letter"]["id"]) == ("job", by_page["id"])
    found = (await client.get("/autofill/cover-letter", params={"company": "HOOLI", "title": "swe intern"})).json()
    assert (found["match"], found["letter"]["id"]) == ("job", by_name["id"])
    # The job id wins over a page address that names another letter.
    found = (await client.get("/autofill/cover-letter", params={"job_id": job, "page_url": "https://jobs.test/p/1"})).json()
    assert found["letter"]["id"] == for_job["id"]
    found = (await client.get("/autofill/cover-letter", params={"page_url": "https://elsewhere.test"})).json()
    assert (found["match"], found["letter"]["id"]) == ("default", general["id"])


async def test_a_pending_letter_is_never_offered_to_a_form(student):
    client, me = student
    await client.post(f"{me}/letters/generate", json={"posting": "x", "company": "Hooli", "title": "SWE", "writer": "claude"})
    found = (await client.get("/autofill/cover-letter", params={"company": "Hooli", "title": "SWE"})).json()
    assert found == {"letter": None, "match": None}


async def test_the_extension_writes_a_letter_and_fetches_its_file(student, use_model):
    client, _me = student
    use_model(json.dumps({"letter": "Dear team,\n\nHello there.", "missing": []}))
    res = await client.post("/autofill/cover-letter", json={"posting": "Build things", "company": "Hooli", "title": "SWE", "writer": "local"})
    assert res.status_code == 200, res.text
    letter = res.json()
    assert letter["source"] == "ollama"
    docx = await client.get(f"/autofill/cover-letter/{letter['id']}/file", params={"format": "docx"})
    assert docx.status_code == 200 and zipfile.is_zipfile(io.BytesIO(docx.content))
    txt = await client.get(f"/autofill/cover-letter/{letter['id']}/file", params={"format": "txt"})
    assert "Hello there." in txt.text
    assert (await client.get(f"/autofill/cover-letter/{uuid.uuid4()}/file", params={"format": "txt"})).status_code == 404
    assert (await client.get(f"/autofill/cover-letter/{letter['id']}/file", params={"format": "original"})).status_code == 422


async def test_typed_letters_stop_at_their_cap(student, monkeypatch):
    """Fault (2026-12-31 audit): POST /letters had no cap, each letter up to 10,000 characters."""
    monkeypatch.setattr(letters, "MAX_OWN", 2)
    client, me = student
    codes = [(await client.post(f"{me}/letters", json={"name": f"L{i}", "text": LETTER})).status_code
             for i in range(3)]
    assert codes == [201, 201, 409]


async def test_letters_sent_at_once_never_pass_the_cap(student, monkeypatch):
    """The count and the insert are serialized by the applicant's lock."""
    import asyncio

    monkeypatch.setattr(letters, "MAX_OWN", 3)
    client, me = student
    answers = await asyncio.gather(*(client.post(f"{me}/letters", json={"name": f"L{i}", "text": LETTER})
                                     for i in range(8)))
    codes = sorted(res.status_code for res in answers)
    assert codes.count(201) == 3, codes


async def test_two_letters_made_default_at_once_leave_one_default(student, database):
    """Fault (2026-12-31 audit): both cleared the other default, then the second commit broke the one-default index (500)."""
    import asyncio

    client, me = student
    ids = [(await client.post(f"{me}/letters", json={"name": f"L{i}", "text": LETTER})).json()["id"] for i in range(2)]
    answers = await asyncio.gather(*(client.patch(f"{me}/letters/{i}", json={"is_default": True}) for i in ids))
    assert sorted(res.status_code for res in answers) == [200, 200]
    async with database() as session:
        assert await session.scalar(text("SELECT count(*) FROM cover_letters WHERE is_default")) == 1


@pytest.mark.parametrize("body", [{"name": "a\u0000b", "text": LETTER}, {"name": "General", "text": "a\u0000b"}])
async def test_a_nul_byte_is_a_422_not_a_500(student, body):
    client, me = student
    assert (await client.post(f"{me}/letters", json=body)).status_code == 422
