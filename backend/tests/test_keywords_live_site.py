import pytest
from workit_scout.llm import LLM, ScoutUnavailable

from app.config import get_settings
from app.models.jobs import Job_Post
from app.services import keywords

pytestmark = pytest.mark.anyio


def _job() -> Job_Post:
    return Job_Post(title="Backend Intern", company_name="Acme", description="Requirements\nPython and Docker\nNice to have\nKubernetes")


async def test_the_live_site_reads_keywords_with_no_model(monkeypatch):
    monkeypatch.setattr(get_settings(), "hireloop_hosted", True)
    job = _job()
    found, asked = await keywords.ensure(job, LLM.offline())
    assert {k.keyword: k.kind for k in found} == {"Python": "required", "Docker": "required", "Kubernetes": "preferred"}
    assert asked is False
    assert keywords.cached(job) == found


async def test_a_self_hosted_stack_still_says_its_model_is_down(monkeypatch):
    monkeypatch.setattr(get_settings(), "hireloop_hosted", False)
    with pytest.raises(ScoutUnavailable):
        await keywords.ensure(_job(), LLM.offline())
