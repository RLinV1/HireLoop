"""
The ATS score (docs/ats_score.md): the rules in services/ats_score.py, pure,
and POST /applicants/{id}/ats-score through the API on real Postgres, with a
scripted model standing in for Ollama. backend/CLAUDE.md's Tests section has
the setup.
"""

import json
import uuid

import httpx
import pytest
from sqlalchemy import text
from workit_scout.llm import ScoutUnavailable, Spent
from workit_scout.testing import ScriptedLLM

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.keywords import Keyword
from app.services import ats_score
from tests import fake_models

APPLY_URL = "https://boards.example.com/acme/ats-1"
DESCRIPTION = """About the role
You will build data services.
Requirements:
- 2+ years with Python and SQL
- Docker and AWS
- Go to market experience is not needed
Preferred Qualifications
- Kubernetes is a plus
"""

UPLOAD = """Sam Seeker
sam@example.com | (555) 123-4567
Experience
Data Engineer, Acme   Jun 2023 - Present
• Built Python pipelines that load 2M rows a day
• Moved reports to AWS and cut cost 30%
• Wrote SQL for the sales team
Education
B.S. Computer Science, May 2023
Skills
Python, SQL, AWS, Git
"""


# --- the rules ---------------------------------------------------------------


def test_posting_keywords_come_from_the_catalog_with_their_kind():
    found = ats_score.posting_keywords("Data Engineer", DESCRIPTION)

    assert [(k.keyword, k.kind) for k in found] == [
        ("Python", "required"), ("SQL", "required"), ("Docker", "required"), ("AWS", "required"),
        ("Kubernetes", "preferred"),
    ]


@pytest.mark.parametrize("line", [
    "Go to market with us", "You can work remote", "A solid grasp of math", "Make sure you rest",
    "Intern for Spring 2027", "Attach your CV",
])
def test_an_everyday_word_is_no_skill(line):
    assert ats_score.posting_keywords("Analyst", line) == []


def test_a_short_skill_counts_in_its_own_case_mid_line():
    assert [k.keyword for k in ats_score.posting_keywords("Engineer", "Services in Go and R")] == ["Go", "R"]


def test_title_words_drop_the_level():
    assert ats_score.title_words("Senior Data Analyst II (Remote)") == ["data", "analyst"]


def test_a_keyword_shows_under_another_spelling():
    assert ats_score.shows("Built UIs in ReactJS", "React")
    assert not ats_score.shows("Built Django apps", "Go")


def test_a_strong_upload_scores_high_and_says_what_is_missing():
    resume = ats_score.from_upload(UPLOAD * 3)
    found = ats_score.posting_keywords("Data Engineer", DESCRIPTION)

    report = ats_score.score(resume, "Data Engineer", found)

    checks = {c.id: c for c in report.checks}
    assert checks["sections"].points == checks["sections"].max
    assert checks["title"].points == checks["title"].max
    assert [k.keyword for k in report.keywords if not k.found] == ["Docker", "Kubernetes"]
    assert any("Docker" in s.text and s.priority == "high" for s in report.suggestions)
    assert 70 <= report.score <= 95


def test_one_missing_skill_is_called_it_not_them():
    resume = ats_score.from_upload(UPLOAD * 3)
    found = ats_score.posting_keywords("Data Engineer", "Requirements:\n- Docker\n")
    report = ats_score.score(resume, "Data Engineer", found)
    ask = next(s.text for s in report.suggestions if s.text.startswith("The posting asks for"))
    assert "If you have used it, name it" in ask


def test_the_companys_name_is_no_skill():
    text = "Acme Robotics builds things.\nRequirements:\n- Python\n"
    assert [k.keyword for k in ats_score.posting_keywords("Engineer", text, "Acme Robotics")] == ["Python"]
    assert "Robotics" in [k.keyword for k in ats_score.posting_keywords("Engineer", text)]


def test_the_score_is_the_same_every_time():
    resume = ats_score.from_upload(UPLOAD)
    found = ats_score.posting_keywords("Data Engineer", DESCRIPTION)
    assert len({ats_score.score(resume, "Data Engineer", found).score for _ in range(5)}) == 1


def test_an_unreadable_file_scores_near_zero():
    report = ats_score.score(ats_score.from_upload(""), "Data Engineer", [Keyword(keyword="Python", kind="required")])

    assert report.score <= 10
    assert report.suggestions[0].priority == "high"
    assert "can't read text" in report.suggestions[0].text


def test_missing_sections_and_contact_cost_points():
    bare = "Did things at places for years and years. " * 60
    report = ats_score.score(ats_score.from_upload(bare), "Engineer", [])

    sections = next(c for c in report.checks if c.id == "sections")
    assert sections.points == 0
    texts = " ".join(s.text for s in report.suggestions)
    assert "email" in texts and "Experience" in texts and "Education" in texts


def test_a_posting_with_no_keywords_leaves_that_check_out():
    report = ats_score.score(ats_score.from_upload(UPLOAD), "Engineer", [])
    assert "keywords" not in {c.id for c in report.checks}
    assert 0 <= report.score <= 100


# --- the route ---------------------------------------------------------------


class QueuedLLM(ScriptedLLM):
    """A model whose structured replies come in order, one per call."""

    def __init__(self, *replies):
        super().__init__("unused")
        self.replies = list(replies)

    async def _complete_schema(self, client, endpoint, messages, name, schema, max_tokens=None):
        self.prompts.append(list(messages))
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply, Spent(1, 1)


async def _seed_applicant(session) -> uuid.UUID:
    applicant_id = uuid.uuid4()
    await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
    await session.execute(
        text("INSERT INTO applicant_profiles (id, email, full_name, phone_number)"
             " VALUES (:id, :email, 'Sam Seeker', '555-123-4567')"),
        {"id": applicant_id, "email": f"sam{applicant_id.hex[:6]}@example.com"},
    )
    await session.commit()
    return applicant_id


def _sign_in(applicant_id: uuid.UUID) -> None:
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id, email="sam@example.com", full_name="Sam Seeker",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )


@pytest.fixture
async def student(database):
    """A signed-in applicant with a bank and a built resume (the default).
    Yields (client, applicant id, the built resume's id)."""
    async with database() as session:
        applicant_id = await _seed_applicant(session)
    _sign_in(applicant_id)
    me = f"/applicants/{applicant_id}"
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(f"{me}/bank/entries", json={
                "section": "experience", "title": "Data Engineer", "organization": "Acme",
                "start_month": "2024-06", "end_month": "2025-08",
                "bullets": ["Built python pipelines for 2M rows a day", "Ran SQL reports on AWS"],
            })
            assert res.status_code == 201, res.text
            res = await client.post(f"{me}/bank/skills", json={"name": "Docker", "group": "Tools"})
            assert res.status_code == 201, res.text
            res = await client.post(f"{me}/built-resumes", json={"name": "Base Resume"})
            assert res.status_code == 201, res.text
            yield client, applicant_id, res.json()["id"]
    finally:
        app.dependency_overrides.pop(get_current_account, None)
        fake_models.clear()


async def _seed_posting(database) -> str:
    async with database() as session:
        posting = await session.scalar(
            text("INSERT INTO job_postings (title, status, company_name, apply_url, description)"
                 " VALUES ('Data Engineer', 'published', 'Acme', :url, :description) RETURNING id"),
            {"url": APPLY_URL, "description": DESCRIPTION},
        )
        await session.commit()
    return str(posting)


async def _seed_upload(database, applicant_id) -> str:
    async with database() as session:
        upload = await session.scalar(
            text("INSERT INTO resumes (applicant_id, original_filename, raw_text)"
                 " VALUES (:a, 'sam.pdf', :t) RETURNING id"),
            {"a": applicant_id, "t": UPLOAD},
        )
        await session.commit()
    return str(upload)


@pytest.mark.anyio
async def test_the_default_resume_scores_against_a_listed_posting(student, database):
    client, applicant_id, built_id = student
    posting = await _seed_posting(database)

    res = await client.post(f"/applicants/{applicant_id}/ats-score", json={"job_posting_id": posting})

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["resume_kind"] == "built" and body["resume_id"] == built_id
    assert body["keywords_from"] == "rules"
    found = {k["keyword"]: k["found"] for k in body["keywords"]}
    assert found == {"Python": True, "SQL": True, "Docker": True, "AWS": True, "Kubernetes": False}
    assert 0 < body["score"] <= 100
    assert body["refined"] is False


@pytest.mark.anyio
async def test_an_upload_scores_against_a_pasted_posting(student, database):
    client, applicant_id, _ = student
    upload = await _seed_upload(database, applicant_id)

    res = await client.post(f"/applicants/{applicant_id}/ats-score", json={
        "resume_id": upload, "title": "Data Engineer", "description": DESCRIPTION})

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["resume_kind"] == "uploaded" and body["job_posting_id"] is None
    assert {c["id"] for c in body["checks"]} == {"keywords", "title", "sections", "parsing", "impact"}


@pytest.mark.anyio
async def test_another_applicants_resume_is_not_found(student, database):
    client, applicant_id, _ = student
    async with database() as session:
        other = await _seed_applicant(session)
    upload = await _seed_upload(database, other)

    res = await client.post(f"/applicants/{applicant_id}/ats-score", json={
        "resume_id": upload, "title": "Data Engineer", "description": DESCRIPTION})

    assert res.status_code == 404


@pytest.mark.anyio
async def test_a_posting_is_required(student):
    client, applicant_id, _ = student
    res = await client.post(f"/applicants/{applicant_id}/ats-score", json={})
    assert res.status_code == 422


@pytest.mark.anyio
async def test_refine_adds_model_keywords_and_suggestions_without_identity(student, database):
    client, applicant_id, _ = student
    posting = await _seed_posting(database)
    fake = QueuedLLM(
        json.dumps({"keywords": [{"keyword": "Python", "kind": "required"}, {"keyword": "dbt", "kind": "required"}]}),
        json.dumps({"suggestions": [{"priority": "high", "text": "Lead the Acme bullet with the 2M rows."}]}),
    )
    fake_models.use(fake)

    res = await client.post(f"/applicants/{applicant_id}/ats-score",
                            json={"job_posting_id": posting, "refine": True})

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["keywords_from"] == "model" and body["refined"] is True
    assert [k["keyword"] for k in body["keywords"]] == ["Python", "dbt"]
    assert body["suggestions"][-1] == {
        "priority": "high", "text": "Lead the Acme bullet with the 2M rows.", "by": "model"}
    sent = json.dumps(fake.prompts)
    assert "Sam Seeker" not in sent and "555-123-4567" not in sent

    # The posting's keywords are now cached: a plain score reads them.
    again = (await client.post(f"/applicants/{applicant_id}/ats-score", json={"job_posting_id": posting})).json()
    assert again["keywords_from"] == "model"


@pytest.mark.anyio
async def test_a_failed_refine_still_scores(student, database):
    client, applicant_id, _ = student
    posting = await _seed_posting(database)
    fake_models.use(QueuedLLM(ScoutUnavailable("offline")))

    res = await client.post(f"/applicants/{applicant_id}/ats-score",
                            json={"job_posting_id": posting, "refine": True})

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["refined"] is False and body["refine_note"]
    assert body["keywords_from"] == "rules"


@pytest.mark.anyio
async def test_refine_at_the_cap_says_so(student, database, monkeypatch):
    client, applicant_id, _ = student
    posting = await _seed_posting(database)
    monkeypatch.setattr(get_settings(), "ai_tailor_cap", 0)
    fake = QueuedLLM()
    fake_models.use(fake)

    res = await client.post(f"/applicants/{applicant_id}/ats-score",
                            json={"job_posting_id": posting, "refine": True})

    assert res.status_code == 200
    assert "Tailor runs" in res.json()["refine_note"]
    assert fake.prompts == []


@pytest.mark.parametrize(
    "text",
    [
        "Jane Doe\njordan.rivera.1797067080756@example.com",
        "Jane Doe\ngithub.com/jd/repo/commit/12345678901",
    ],
)
def test_digits_inside_an_email_or_a_link_are_no_phone(text):
    assert not ats_score.from_upload(text).has_phone


def test_a_written_phone_still_counts():
    assert ats_score.from_upload("Jane Doe\n(631) 555-0100").has_phone
    assert ats_score.from_upload("Jane Doe\n+1 631.555.0100 | jane@example.com").has_phone
