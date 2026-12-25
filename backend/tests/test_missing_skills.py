import json
import uuid

import pytest
from sqlalchemy import text

from app.models.jobs import Job_Post
from app.services import keywords, missing_skills
from tests.test_saved_jobs import student  # noqa: F401


def _job(title: str, *words: str | None, stale: bool = False) -> Job_Post:
    job = Job_Post(id=uuid.uuid4(), title=title, description="Build things.")
    if words != (None,):
        job.keywords = [{"keyword": w, "kind": "required"} for w in words]
        job.keywords_hash = "old" if stale else keywords.posting_hash(job)
    return job


def _saved(*jobs: Job_Post):
    return [(job, job.title, "Acme") for job in jobs]


def _counts(found) -> dict[str, int]:
    return {s.name: len(s.jobs) for s in found.skills}


def test_the_skills_asked_for_most_come_first_with_their_jobs():
    a, b, c = _job("A", "Docker", "Kubernetes"), _job("B", "Kubernetes", "Docker"), _job("C", "Kubernetes", "Rust")

    found = missing_skills.count(_saved(a, b, c), "")

    assert [(s.name, [j.title for j in s.jobs]) for s in found.skills] == [
        ("Kubernetes", ["A", "B", "C"]), ("Docker", ["A", "B"]),
    ]
    assert found.skills[0].jobs[0].id == a.id
    assert found.skills[0].jobs[0].company == "Acme"


def test_a_job_with_no_keywords_or_stale_ones_is_not_read():
    read = [_job("A", "Kubernetes"), _job("B", "Kubernetes"), _job("C")]
    unread = [_job("D", None), _job("E", "Kubernetes", stale=True)]

    found = missing_skills.count(_saved(*read, *unread), "")

    assert (found.saved_jobs, found.read_jobs) == (5, 3)
    assert _counts(found) == {"Kubernetes": 2}


def test_a_skill_the_experiences_show_in_any_spelling_is_not_missing():
    jobs = [_job("A", "React", "HTML/CSS", "Kubernetes"), _job("B", "React", "HTML/CSS", "Kubernetes")]

    found = missing_skills.count(_saved(*jobs), "Built a site in ReactJS with HTML and CSS")

    assert _counts(found) == {"Kubernetes": 2}


def test_two_spellings_are_one_skill_and_a_job_counts_once():
    jobs = [_job("A", "React", "ReactJS"), _job("B", "react"), _job("C", "React.js")]

    assert _counts(missing_skills.count(_saved(*jobs), "")) == {"React": 3}


@pytest.mark.parametrize("word", ["Bachelor's Degree", "Spanish", "5+ years of experience"])
def test_what_is_no_skill_is_never_listed(word):
    assert missing_skills.count(_saved(_job("A", word), _job("B", word)), "").skills == []


def test_the_list_is_short():
    words = ("Python", "Java", "Rust", "Docker", "Kubernetes", "Terraform", "React", "SQL", "AWS", "Swift", "Kotlin", "PHP")
    assert len(missing_skills.count(_saved(_job("A", *words), _job("B", *words)), "").skills) == missing_skills.MOST


async def _posting(database, applicant_id, words: list[str] | None, stage: str = "saved") -> str:
    job_id = uuid.uuid4()
    async with database() as session:
        await session.execute(
            text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url, keywords, keywords_hash)"
                " VALUES (:id, 'Engineer', 'published', 'Acme', :url, CAST(:words AS jsonb), :hash)"
            ),
            {
                "id": job_id,
                "url": f"https://job-boards.greenhouse.io/acme/jobs/{job_id.hex}",
                "words": json.dumps([{"keyword": w, "kind": "required"} for w in words]) if words is not None else None,
                "hash": keywords.posting_text_hash("Engineer", None) if words is not None else None,
            },
        )
        await session.execute(
            text(
                "INSERT INTO job_applications (applicant_id, job_id, stage, applied_at) VALUES (:a, :j, :s, NULL)"
            ),
            {"a": applicant_id, "j": job_id, "s": stage},
        )
        await session.commit()
    return str(job_id)


@pytest.mark.anyio
async def test_the_route_counts_saved_jobs_and_drops_a_skill_once_added(student, database):  # noqa: F811
    client, me = student
    first = await _posting(database, me, ["Kubernetes", "Docker"])
    second = await _posting(database, me, ["Kubernetes", "Docker"])
    await _posting(database, me, None)
    await _posting(database, me, ["Kubernetes"], stage="queued")

    body = (await client.get(f"/applicants/{me}/bank/missing-skills")).json()

    assert (body["saved_jobs"], body["read_jobs"]) == (3, 2)
    assert [s["name"] for s in body["skills"]] == ["Docker", "Kubernetes"]
    assert {j["id"] for j in body["skills"][1]["jobs"]} == {first, second}

    assert (await client.post(f"/applicants/{me}/bank/skills", json={"name": "Kubernetes"})).status_code == 201
    after = (await client.get(f"/applicants/{me}/bank/missing-skills")).json()
    assert [s["name"] for s in after["skills"]] == ["Docker"]


@pytest.mark.anyio
async def test_another_accounts_missing_skills_are_refused(student):  # noqa: F811
    client, _ = student
    assert (await client.get(f"/applicants/{uuid.uuid4()}/bank/missing-skills")).status_code == 403
