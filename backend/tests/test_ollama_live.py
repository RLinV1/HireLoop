"""
The three writing features against a real Ollama model (opt-in): reading an
uploaded resume, Tailor and a written cover letter, each through its HTTP
route, with real Postgres and nothing faked but Storage and text extraction.

Skipped unless OLLAMA_LIVE_MODEL names an installed model, such as
`OLLAMA_LIVE_MODEL=qwen3.5:4b uv run pytest tests/test_ollama_live.py -s`.
OLLAMA_LIVE_URL is Ollama's address (default http://localhost:11434). A
CPU-only machine needs a few minutes. What each step read and wrote goes to
OLLAMA_LIVE_OUT (a JSON file) when set, for a person to check the wording.
"""

import json
import os
import time
import uuid

import httpx
import pytest
from sqlalchemy import text
from workit_scout.identity import placeholders_in

from app.main import app
from app.services import cover_letters as letters
from app.services import local_models, models
from tests import fake_models, test_tailor
from tests.test_bank_import import upload  # noqa: F401 (a fixture)

MODEL = os.environ.get("OLLAMA_LIVE_MODEL")
URL = os.environ.get("OLLAMA_LIVE_URL", "http://localhost:11434")

pytestmark = [
    pytest.mark.anyio,
    pytest.mark.skipif(not MODEL, reason="OLLAMA_LIVE_MODEL is not set"),
]

# A whole resume as a PDF's text layer gives it, header and all, so identity
# removal runs as it does on a real upload.
RESUME = """\
Jordan Rivera
jordan.rivera@example.com | (631) 555-0142 | github.com/jrivera-dev | linkedin.com/in/jordan-rivera
Education
Stony Brook University  Expected May 2027
B.S. in Computer Science, Honors
GPA: 3.71/4.00
Coursework: Data Structures, Operating Systems, Databases, Computer Networks
Experience
Software Engineering Intern  Jun 2026 - Aug 2026
Brightwater Analytics  New York, NY
• Built a Kotlin and Quarkus service that tracks message lag across 40 Kafka topics
• Cut alert noise by 35% by grouping duplicate incidents before paging on-call engineers
• Wrote integration tests with Testcontainers for Redis and PostgreSQL
Web Development Intern  Aug 2025 - Oct 2025
Voltway  Remote
• Built reusable React and TypeScript form components for a product landing page
• Added client-side validation that reduced bad sign-up submissions by 20%
Projects
PriceWatch  Jan 2026 - Apr 2026
Python, FastAPI, PostgreSQL, Docker
• Built an API that tracks price changes for 2,000 products and sends email alerts
• Deployed the service on AWS with GitHub Actions running tests on every push
Skills
Languages: Python, Kotlin, Java, TypeScript, SQL
Tools: Docker, Kubernetes, Redis, PostgreSQL, Git, AWS
"""

POSTING_TITLE = "Backend Software Engineer, New Grad"
POSTING = """\
About the role
Our Platform team builds the services that move billions of events a day for \
our customers. As a new grad backend engineer you will design, build and run \
APIs and data pipelines in Java and Kotlin, and own them in production.

What you'll do
- Build and operate backend services in Kotlin or Java on Kubernetes
- Design REST APIs and event-driven pipelines with Kafka
- Improve reliability: monitoring, alerting and on-call
- Write automated tests and take part in code review

What we're looking for
- A degree in Computer Science or a related field, graduating by summer 2027
- Experience with Java or Kotlin, and one of Python or Go
- Knowledge of SQL databases such as PostgreSQL
- Familiarity with Docker and Kubernetes
- Bonus: Redis, Kafka, AWS

Benefits
Health insurance, a learning budget and a hybrid office in New York.
"""

NOTES: dict = {"model": MODEL, "steps": {}}


@pytest.fixture(autouse=True)
def local_ai(monkeypatch):
    """Local AI turned on with the model under test, as Settings > AI Models
    leaves it; the cached LLMs are built again for it. The suite's offline
    stand-in (conftest.py) comes off, so the routes build real ones."""
    fake_models.clear()
    monkeypatch.setenv("SCOUT_BASE_URL", f"{URL}/v1")
    monkeypatch.setenv("SCOUT_MODEL", MODEL or "")
    models.get_scout_settings.cache_clear()
    models._built.cache_clear()
    local_models.set_enabled(True)
    local_models.set_chosen(MODEL)
    yield
    local_models.set_enabled(False)
    local_models.set_chosen(None)
    models.get_scout_settings.cache_clear()
    models._built.cache_clear()


@pytest.fixture(scope="module", autouse=True)
def write_notes():
    yield
    if out := os.environ.get("OLLAMA_LIVE_OUT"):
        with open(out, "w") as f:
            json.dump(NOTES, f, indent=1)


def _no_placeholders(value: str) -> None:
    assert not placeholders_in(value), f"a privacy placeholder reached saved text: {value!r}"


async def _timed(step: str, call):
    started = time.monotonic()
    res = await call
    NOTES["steps"][step] = {"seconds": round(time.monotonic() - started, 1), "status": res.status_code}
    return res


async def _seed_posting(database) -> str:
    async with database() as session:
        posting = await session.scalar(
            text(
                "INSERT INTO job_postings (title, status, company_name, apply_url, description, experience_level)"
                " VALUES (:title, 'published', 'Northwind Data', :url, :description, 'new_grad') RETURNING id"
            ),
            {"title": POSTING_TITLE, "url": f"https://boards.greenhouse.io/northwind/jobs/{uuid.uuid4().hex[:8]}",
             "description": POSTING},
        )
        await session.commit()
    return str(posting)


async def test_reading_tailoring_and_a_cover_letter_on_a_real_ollama_model(database, upload, monkeypatch):  # noqa: F811
    async with database() as session:
        applicant_id = await test_tailor._seed_applicant(session)
    test_tailor._sign_in(applicant_id)
    transport = httpx.ASGITransport(app=app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=None) as client:
            student = test_tailor.Student(client, applicant_id)

            # 1. Resume reading: the upload is read by the model, not the rules.
            res = await _timed("resume_reading", upload(client, applicant_id, RESUME))
            assert res.status_code == 200, res.text
            read = res.json()["bank"]
            NOTES["steps"]["resume_reading"]["bank"] = read
            bank = (await client.get(f"{student.me}/bank")).json()
            NOTES["steps"]["resume_reading"]["entries"] = [
                {k: e[k] for k in ("section", "title", "organization", "start_month", "end_month", "end_kind")}
                | {"bullets": [b["text"] for b in e["bullets"]]}
                for e in bank["entries"]
            ]
            NOTES["steps"]["resume_reading"]["skills"] = [s["name"] for s in bank["skills"]]
            assert (read["read_by"], read["read_model"]) == ("model", MODEL), read
            sections = [e["section"] for e in bank["entries"]]
            assert sections.count("experience") == 2 and "education" in sections and "projects" in sections
            assert "Kotlin" in NOTES["steps"]["resume_reading"]["skills"]
            for entry in bank["entries"]:
                _no_placeholders(json.dumps(entry))

            # 2. Tailor: the posting's keywords (small model), then the rewording (large).
            student.base = await student.generate()
            posting = await _seed_posting(database)
            res = await _timed("tailor_match", student.match(posting))
            assert res.status_code == 200, res.text
            NOTES["steps"]["tailor_match"]["missing"] = [k["keyword"] for k in res.json()["missing"]]
            res = await _timed("tailor_run", student.tailor(posting))
            assert res.status_code == 200, res.text
            body = res.json()
            rewords = [{"before": c["before"], "after": c["text"]} for c in body["edits"] if c["kind"] == "reword"]
            NOTES["steps"]["tailor_run"] |= {"rewords": rewords, "dropped": body["dropped"]}
            assert rewords, f"the model proposed no wording the truth rule kept: {body}"
            for change in rewords:
                _no_placeholders(change["after"])

            # 3. A cover letter written by the local model for the same posting.
            res = await _timed("cover_letter", client.post(
                f"{student.me}/letters/generate", json={"job_id": posting, "writer": "local"}))
            assert res.status_code == 200, res.text
            letter = res.json()
            NOTES["steps"]["cover_letter"]["text"] = letter["text"]
            assert (letter["status"], letter["source"]) == ("ready", "ollama")
            written = letter["text"]
            assert written.count("Dear Hiring Manager,") == 1 and "\n\nSincerely,\n" in written
            body = written.split("Dear Hiring Manager,", 1)[1].rsplit("\n\nSincerely,", 1)[0]
            NOTES["steps"]["cover_letter"]["body_words"] = len(body.split())
            assert len(body.split()) >= letters.SHORT  # a full page, not a note
            assert "Northwind" in body
            _no_placeholders(letter["text"])
    finally:
        test_tailor.app.dependency_overrides.pop(test_tailor.get_current_account, None)
