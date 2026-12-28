# ruff: noqa: F811  (pytest fixtures imported from the Tailor and MCP tests)
"""
Tailor with my Claude (docs/tailor_resume.md): with My Claude as the writer
(Settings > AI Models), a Tailor press leaves the run for the applicant's
own Claude (tailor_requests) instead of calling the stack's model; Claude
reads it over MCP (get_pending_tailoring) and saves its rewordings
(save_tailored_resume), which go through the same truth rule and save as a
local run's; the Tailor screen polls GET .../tailor/requests/{id}.
"""

import uuid

import pytest
from sqlalchemy import text
from workit_scout.llm import LLM

from app.config import get_settings
from tests import fake_models
from tests.test_hireloop_mcp import _token, _tool, running  # noqa: F401  (fixture)
from tests.test_tailor import (  # noqa: F401  (fixtures)
    _seed_posting,
    signed_in,
    student,
    use_model,
)

pytestmark = pytest.mark.anyio


async def _use_claude(database, applicant_id: uuid.UUID) -> None:
    async with database() as session:
        await session.execute(
            text("INSERT INTO ai_preferences (applicant_id, writer) VALUES (:id, 'claude')"), {"id": applicant_id})
        await session.commit()


async def _ask(student, database) -> tuple[str, str]:
    """A Tailor press with My Claude as the writer: the posting and the run's id."""
    await _use_claude(database, student.id)
    posting = await _seed_posting(database)
    status, lines = await student.stream(posting, skills=["Python"])
    assert status == 200, lines
    assert [line["type"] for line in lines] == ["waiting"]
    return posting, lines[0]["request_id"]


async def _status(student, request_id: str) -> dict:
    res = await student.client.get(f"{student.me}/tailor/requests/{request_id}")
    assert res.status_code == 200, res.text
    return res.json()


async def test_with_my_claude_a_press_waits_for_claude_and_calls_no_model(running, student, database, use_model):
    fake = use_model(["the stack's model must not be asked"])

    _, request_id = await _ask(student, database)

    assert fake.prompts == []
    assert (await _status(student, request_id))["status"] == "pending"
    token = await _token(student.id)
    runs = (await _tool(token, "get_pending_tailoring"))["structuredContent"]["runs"]
    assert [r["request_id"] for r in runs] == [request_id]
    assert "b2: Wrote billing services in python" in runs[0]["resume_and_posting"]
    assert "Answer with JSON only" in runs[0]["instructions"]
    assert runs[0]["picked_skills"] == ["Python"]


async def test_claude_s_save_makes_the_tailored_resume_under_the_truth_rule(running, student, database):
    posting, request_id = await _ask(student, database)
    token = await _token(student.id)

    saved = await _tool(token, "save_tailored_resume", {
        "request_id": request_id,
        "rewords": [
            {"bullet": "b2", "text": "Built Python billing services packaged with Docker"},
            {"bullet": "b1", "text": "Fixed bugs in a React dashboard running on Kubernetes for 30 teams"},
        ],
        "placements": [{"skill": "Python", "group": "Languages", "after": 0}],
    })

    assert not saved.get("isError"), saved
    assert saved["structuredContent"]["reworded"] == 1
    assert saved["structuredContent"]["dropped"] == 1
    done = await _status(student, request_id)
    assert done["status"] == "done"
    result = done["result"]
    assert result["resume"]["job_posting_id"] == posting
    assert [e["text"] for e in result["edits"] if e["kind"] == "reword"] == [
        "Built Python billing services packaged with Docker"]
    assert "Built Python billing services" in await student.words(result["resume"]["id"])
    assert (await _tool(token, "get_pending_tailoring"))["structuredContent"]["runs"] == []

    again = await _tool(token, "save_tailored_resume", {"request_id": request_id, "rewords": []})
    assert again["isError"] and "already done" in again["content"][0]["text"]


async def test_a_resume_changed_after_the_press_fails_the_run(running, student, database):
    _, request_id = await _ask(student, database)
    bank = (await student.client.get(f"{student.me}/bank")).json()
    b2 = bank["entries"][0]["bullets"][1]["id"]
    await student.client.patch(
        f"{student.me}/built-resumes/{student.base}/choices", json={"bullets": [{"bullet_id": b2, "shown": False}]})
    token = await _token(student.id)

    saved = await _tool(token, "save_tailored_resume", {
        "request_id": request_id, "rewords": [{"bullet": "b1", "text": "Fixed bugs in a React dashboard"}]})

    assert saved["isError"] and "changed" in saved["content"][0]["text"]
    failed = await _status(student, request_id)
    assert failed["status"] == "failed" and "Tailor Resume" in failed["error"]
    assert not [r for r in await student.resumes() if r["job_posting_id"]]


async def test_another_applicant_s_run_is_not_found(running, student, database, signed_in):
    _, request_id = await _ask(student, database)
    other = uuid.uuid4()
    async with database() as session:
        await session.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": other})
        await session.execute(text(
            "INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :e, 'Other')"),
            {"id": other, "e": f"o{other.hex[:6]}@example.com"})
        await session.commit()
    token = await _token(other)

    saved = await _tool(token, "save_tailored_resume", {"request_id": request_id, "rewords": []})

    assert saved["isError"] and "No Tailor run" in saved["content"][0]["text"]
    res = await student.client.get(f"/applicants/{other}/tailor/requests/{request_id}")
    assert res.status_code == 404


async def test_the_tailor_prompt_and_tools_are_listed(running, student):
    from tests.test_hireloop_mcp import _call

    token = await _token(student.id)
    tools = {t["name"] for t in (await _call(token, "tools/list")).json()["result"]["tools"]}
    assert {"get_pending_tailoring", "save_tailored_resume"} <= tools
    prompts = (await _call(token, "prompts/list")).json()["result"]["prompts"]
    assert "tailor_my_hireloop_resume" in {p["name"] for p in prompts}


async def test_the_live_site_leaves_every_run_for_the_applicant_s_own_ai(running, student, database, monkeypatch):
    monkeypatch.setattr(get_settings(), "hireloop_hosted", True)
    fake_models.use(LLM.offline())
    try:
        posting = await _seed_posting(database, cached=False)
        match = await student.client.post(
            f"{student.me}/tailor/match", json={"job_posting_id": posting, "built_resume_id": student.base})
        assert match.status_code == 200, match.text
        status, lines = await student.stream(posting)
        assert status == 200 and [line["type"] for line in lines] == ["waiting"], lines
        saved = await _tool(await _token(student.id), "save_tailored_resume", {
            "request_id": lines[0]["request_id"],
            "rewords": [{"bullet": "b2", "text": "Built billing services in Python"}]})
        assert not saved.get("isError"), saved
    finally:
        fake_models.clear()
