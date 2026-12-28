"""
The extension panel's resume and ATS score (routers/autofill_resumes.py,
docs/extension-resume.md) on real Postgres: which resume the form gets, the
saved posting a page's address matches, and the score of the open page.
backend/CLAUDE.md's Tests section has the setup.
"""

import uuid

import httpx
import pytest
from sqlalchemy import text

from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from tests import fake_models

pytestmark = pytest.mark.anyio

POSTING_URL = "https://acme.wd5.myworkdayjobs.com/careers/job/Remote/Data-Engineer_R123"
APPLY_PAGE = "https://acme.wd5.myworkdayjobs.com/en-US/careers/job/Remote/Data-Engineer_R123/apply/applyManually"
DESCRIPTION = "About the role\nRequirements:\n- Python and SQL\n- Docker and Kubernetes\n"


def _account(applicant_id: uuid.UUID) -> AuthenticatedAccount:
    return AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam Seeker",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )


@pytest.fixture
async def student(database):
    """A signed-in applicant with a bank and one built resume, which is
    starred (the only one). Yields the client, with `applicant_id`,
    `built_id` and `database` on it."""
    applicant_id = uuid.uuid4()
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name, phone_number)"
                 " VALUES (:id, :email, 'Sam Seeker', '555-123-4567')"),
            {"id": applicant_id, "email": f"sam{applicant_id.hex[:6]}@example.com"},
        )
        await session.commit()
    app.dependency_overrides[get_current_account] = lambda: _account(applicant_id)
    me = f"/applicants/{applicant_id}"
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(f"{me}/bank/entries", json={
                "section": "experience", "title": "Data Engineer", "organization": "Acme",
                "start_month": "2024-06", "end_month": "2025-08",
                "bullets": ["Built Python pipelines for 2M rows a day", "Ran SQL reports"],
            })
            assert res.status_code == 201, res.text
            res = await client.post(f"{me}/built-resumes", json={"name": "Base Resume"})
            assert res.status_code == 201, res.text
            client.applicant_id = applicant_id
            client.built_id = res.json()["id"]
            client.database = database
            yield client
    finally:
        app.dependency_overrides.pop(get_current_account, None)
        fake_models.clear()


async def _posting(database, url=POSTING_URL) -> str:
    async with database() as session:
        posting = await session.scalar(
            text("INSERT INTO job_postings (title, status, company_name, apply_url, description)"
                 " VALUES ('Data Engineer', 'published', 'Acme', :url, :d) RETURNING id"),
            {"url": url, "d": DESCRIPTION},
        )
        await session.commit()
    return str(posting)


async def _upload(database, applicant_id, name="sam.pdf", path="x/sam.pdf") -> str:
    async with database() as session:
        upload = await session.scalar(
            text("INSERT INTO resumes (applicant_id, original_filename, storage_path, raw_text)"
                 " VALUES (:a, :n, :p, 'Sam Seeker\nExperience\nPython') RETURNING id"),
            {"a": applicant_id, "n": name, "p": path},
        )
        await session.commit()
    return str(upload)


async def test_the_starred_built_resume_is_picked_over_an_upload(student):
    upload = await _upload(student.database, student.applicant_id)

    body = (await student.get("/autofill/resumes")).json()

    assert [(r["kind"], r["id"]) for r in body["resumes"]] == [("uploaded", upload), ("built", student.built_id)]
    assert body["picked"]["id"] == student.built_id and body["picked"]["starred"] is True
    assert body["picked"]["view_url"].endswith(f"/resumes/{student.built_id}")
    assert body["resumes"][0]["view_url"].endswith(f"/resumes/uploaded/{upload}")
    assert body["job_posting_id"] is None
    me = (await student.get("/autofill/me")).json()
    assert me["resume"] == {"id": student.built_id, "kind": "built", "filename": "Base Resume.pdf", "is_default": True}


async def test_an_upload_with_no_file_is_not_offered(student):
    await _upload(student.database, student.applicant_id, path=None)
    body = (await student.get("/autofill/resumes")).json()
    assert [r["kind"] for r in body["resumes"]] == ["built"]


async def test_a_resume_tailored_to_the_pages_posting_is_picked(student):
    posting = await _posting(student.database)
    async with student.database() as session:
        tailored = await session.scalar(
            text("INSERT INTO built_resumes (applicant_id, name, template, job_posting_id)"
                 " VALUES (:a, 'For Acme', 'jakes', :j) RETURNING id"),
            {"a": student.applicant_id, "j": posting},
        )
        await session.commit()

    body = (await student.get("/autofill/resumes", params={"page_url": APPLY_PAGE})).json()

    assert body["job_posting_id"] == posting
    assert body["picked"]["id"] == str(tailored) and body["picked"]["tailored_here"] is True
    other = (await student.get("/autofill/resumes", params={"page_url": "https://other.example.com/a/b"})).json()
    assert other["picked"]["id"] == student.built_id


async def test_an_eightfold_form_is_its_posting(student):
    posting = await _posting(student.database, "https://acme.eightfold.ai/careers/job/996478597866?domain=acme.com")
    for page, expected in (
        ("https://acme.eightfold.ai/careers/apply?pid=996478597866", posting),
        ("https://acme.eightfold.ai/careers/apply?pid=996478597867", None),
    ):
        body = (await student.get("/autofill/resumes", params={"page_url": page})).json()
        assert body["job_posting_id"] == expected, page


async def test_the_form_a_job_list_names_is_its_posting(student):
    posting = await _posting(student.database)
    async with student.database() as session:
        await session.execute(
            text("UPDATE job_postings SET form_url = 'https://careers-acme.icims.com/jobs/7/login' WHERE id = :id"),
            {"id": posting},
        )
        await session.commit()

    for page in ("login?mobile=false&width=1140", "data-engineer/candidate", "login"):
        body = (await student.get("/autofill/resumes", params={
            "page_url": f"https://careers-acme.icims.com/jobs/7/{page}",
        })).json()
        assert body["job_posting_id"] == posting, page
    other = (await student.get("/autofill/resumes", params={
        "page_url": "https://careers-acme.icims.com/jobs/8/login",
    })).json()
    assert other["job_posting_id"] is None


async def test_the_apply_page_is_scored_against_its_saved_posting(student):
    await _posting(student.database)

    # The form's own text has no requirements; the saved posting has them.
    res = await student.post("/autofill/ats-score", json={
        "page_url": APPLY_PAGE, "title": "My Information", "posting": "First name Last name Email",
    })

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["job_posting_id"] is not None and body["job_title"] == "Data Engineer"
    assert body["resume_id"] == student.built_id
    found = {k["keyword"]: k["found"] for k in body["keywords"]}
    assert found["Python"] is True and found["Kubernetes"] is False


async def test_a_page_with_no_saved_posting_is_scored_from_its_text(student):
    upload = await _upload(student.database, student.applicant_id)

    res = await student.post("/autofill/ats-score", json={
        "page_url": "https://jobs.example.com/x/1", "title": "Data Engineer", "posting": DESCRIPTION,
        "resume_kind": "uploaded", "resume_id": upload,
    })

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["job_posting_id"] is None and body["resume_kind"] == "uploaded" and body["resume_id"] == upload
    assert {k["keyword"] for k in body["keywords"]} >= {"Python", "Docker"}


async def test_another_applicants_resume_is_refused(student):
    stranger = uuid.uuid4()
    async with student.database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": stranger})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :e, 'Other')"),
            {"id": stranger, "e": f"o{stranger.hex[:6]}@example.com"},
        )
        await session.commit()
    theirs = await _upload(student.database, stranger)

    file = await student.get(f"/autofill/resumes/uploaded/{theirs}/file")
    score = await student.post("/autofill/ats-score", json={
        "title": "Data Engineer", "posting": DESCRIPTION, "resume_kind": "uploaded", "resume_id": theirs,
    })

    assert file.status_code == 404
    assert score.status_code == 404


async def test_an_upload_file_is_read_from_storage(student, monkeypatch):
    upload = await _upload(student.database, student.applicant_id, path="x/sam.pdf")

    async def read(_get, path):
        return b"%PDF-1.4 sam" if path == "x/sam.pdf" else None

    monkeypatch.setattr("app.routers.autofill_resumes.stored_files.read", read)
    res = await student.get(f"/autofill/resumes/uploaded/{upload}/file")

    assert res.status_code == 200
    assert res.content == b"%PDF-1.4 sam"
    assert res.headers["content-type"] == "application/pdf"


# --- filling from the resume ---------------------------------------------------

HEADER = "RAY LIN\nNew York, NY | (212) 555-0199 | ray@resume.dev | linkedin.com/in/raylin\nExperience\nBackend Engineer, Globex\n"


async def _upload_with_entry(database, applicant_id) -> str:
    async with database() as session:
        upload = await session.scalar(
            text("INSERT INTO resumes (applicant_id, original_filename, storage_path, raw_text)"
                 " VALUES (:a, 'ray.pdf', 'x/ray.pdf', :t) RETURNING id"),
            {"a": applicant_id, "t": HEADER},
        )
        await session.execute(
            text("INSERT INTO bank_entries (applicant_id, resume_id, section, title, organization)"
                 " VALUES (:a, :r, 'experience', 'Backend Engineer', 'Globex')"),
            {"a": applicant_id, "r": upload},
        )
        await session.execute(text("UPDATE applicant_profiles SET default_built_resume_id = NULL,"
                                   " default_resume_id = :r WHERE id = :a"), {"r": upload, "a": applicant_id})
        await session.commit()
    return str(upload)


async def test_a_starred_upload_fills_with_its_own_name_contact_and_jobs(student):
    upload = await _upload_with_entry(student.database, student.applicant_id)
    other = await _upload(student.database, student.applicant_id, name="other.pdf", path="x/other.pdf")
    async with student.database() as session:
        await session.execute(
            text("INSERT INTO bank_entries (applicant_id, resume_id, section, title, organization)"
                 " VALUES (:applicant, :resume, 'education', 'Other Degree', 'Other University')"),
            {"applicant": student.applicant_id, "resume": uuid.UUID(other)},
        )
        await session.execute(
            text("INSERT INTO bank_skills (applicant_id, resume_id, name)"
                 " VALUES (:applicant, NULL, 'Shared Skill'),"
                 " (:applicant, :picked, 'Picked Skill'), (:applicant, :other, 'Other Skill')"),
            {"applicant": student.applicant_id, "picked": uuid.UUID(upload), "other": uuid.UUID(other)},
        )
        await session.commit()

    body = (await student.get("/autofill/me")).json()

    assert body["resume"]["id"] == upload
    p = body["profile"]
    assert (p["full_name"], p["first_name"], p["last_name"]) == ("Ray Lin", "Ray", "Lin")
    assert (p["contact_email"], p["phone_number"], p["location"]) == ("ray@resume.dev", "(212) 555-0199", "New York, NY")
    assert p["linkedin_url"] == "https://linkedin.com/in/raylin"
    assert set(body["from_resume"]) == {"name", "email", "phone", "location", "linkedin_url"}
    assert body["bank_from_resume"] is True
    assert {e["organization"] for e in body["bank"]["entries"]} == {"Globex", "Acme"}
    assert {s["name"] for s in body["bank"]["skills"]} == {"Shared Skill", "Picked Skill"}


async def test_a_built_resume_keeps_the_profile_and_shows_its_own_entries(student):
    await _upload_with_entry(student.database, student.applicant_id)

    body = (await student.get("/autofill/me", params={"resume_kind": "built", "resume_id": student.built_id})).json()

    assert body["resume"]["id"] == student.built_id
    assert body["profile"]["full_name"] == "Sam Seeker" and body["from_resume"] == []
    assert [e["organization"] for e in body["bank"]["entries"]] == ["Acme"]


async def test_another_applicants_resume_is_never_used_for_the_fill(student):
    stranger = uuid.uuid4()
    async with student.database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": stranger})
        await session.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :e, 'Other')"),
            {"id": stranger, "e": f"o{stranger.hex[:6]}@example.com"},
        )
        await session.commit()
    theirs = await _upload_with_entry(student.database, stranger)

    body = (await student.get("/autofill/me", params={"resume_kind": "uploaded", "resume_id": theirs})).json()

    assert body["resume"]["id"] == student.built_id
    assert body["profile"]["full_name"] == "Sam Seeker"


async def test_a_draft_is_written_from_the_resume_the_form_gets(student):
    import json

    from workit_scout.testing import ScriptedLLM

    upload = await _upload_with_entry(student.database, student.applicant_id)
    reply = json.dumps({"answer": "I built things.", "missing": []})
    fake = ScriptedLLM([reply])
    fake_models.use(fake)

    picked_upload = await student.post("/autofill/draft", json={
        "question": "Why are you a good fit?", "resume_kind": "uploaded", "resume_id": upload})
    picked_built = await student.post("/autofill/draft", json={
        "question": "Why are you a good fit?", "resume_kind": "built", "resume_id": student.built_id})
    # Nothing named: the form's own pick, the starred upload.
    starred = await student.post("/autofill/draft", json={"question": "Why are you a good fit?"})

    assert picked_upload.status_code == picked_built.status_code == starred.status_code == 200
    sent = ["\n".join(m["content"] for m in prompt) for prompt in fake.prompts]
    assert "Globex" in sent[0] and "Acme" in sent[0]
    assert "Acme" in sent[1] and "Globex" not in sent[1]
    assert "Globex" in sent[2] and "Acme" in sent[2]


async def test_an_added_job_is_scored_from_the_applicants_own_title_and_description(student):
    page = "https://careers.example.com/jobs/added-7"
    added = await student.post("/jobs/added-by-link", json={
        "url": page, "company": "Acme", "title": "Data Engineer", "description": DESCRIPTION, "track_only": True,
    })
    assert added.status_code == 200, added.text
    async with student.database() as session:
        await session.execute(
            text("UPDATE job_postings SET title = 'Typed by someone else' WHERE id = :id"), {"id": added.json()["job_id"]}
        )
        await session.commit()

    res = await student.post("/autofill/ats-score", json={"page_url": page, "title": "My Information", "posting": "Email"})

    assert res.status_code == 200, res.text
    assert res.json()["job_title"] == "Data Engineer"
    assert {k["keyword"] for k in res.json()["keywords"]} >= {"Python", "Docker"}
