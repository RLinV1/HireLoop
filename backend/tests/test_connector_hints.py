import pytest

from app.connector.server import server

pytestmark = pytest.mark.anyio

READS = {
    "get_interviews", "get_my_profile", "get_next_application", "get_pending_questions",
    "get_pending_tailoring", "get_research_task", "get_review_task", "get_writing_samples",
}
REPLACES = {
    "save_answers", "save_company_brief", "save_cover_letter", "save_fact_question", "save_interview_prep",
    "save_people_to_contact", "save_question_answers", "save_review", "save_style_card",
}
REPLACES_ONCE = {"save_tailored_resume"}


async def test_every_tool_says_whether_it_replaces_what_was_saved():
    hints = {tool.name: tool.annotations for tool in await server.list_tools()}

    assert set(hints) == READS | REPLACES | REPLACES_ONCE
    for name, hint in hints.items():
        assert hint.open_world_hint is False, name
        assert hint.read_only_hint is (name in READS), name
        if name not in READS:
            assert hint.destructive_hint is True, name
            assert hint.idempotent_hint is (name in REPLACES), name
