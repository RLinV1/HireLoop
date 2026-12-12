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
