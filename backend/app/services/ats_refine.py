"""
The ATS score's model pass (`refine`, docs/ats_score.md): up to 5 suggestions
from the small model on top of the rules' report. The rules set the score;
this only adds advice. The posting's keywords come from `services/keywords`,
as Tailor's do. `app/scripts/ats_eval.py` runs this against real local
models to pick one.
"""

import re

from workit_scout.identity import Identity
from workit_scout.llm import LLM

from app.schemas.ats_score import ModelSuggestions
from app.services.ats_score import ResumeText
from app.services.matching.embeddings import job_part

# What the model reads of a resume and a posting.
MAX_RESUME_CHARS = 8_000
MAX_JOB_CHARS = 8_000
MAX_SUGGESTIONS = 5
MAX_SUGGESTION_CHARS = 300
# A reply this long is plenty for 5 suggestions, reasoning included.
MAX_TOKENS = 2_000

# One frozen string, so a provider can cache it as a prefix.
PROMPT = """\
You review a resume for one job posting, as a careful career coach. A \
hiring system's screen reads the resume first. Answer with JSON only: \
{"suggestions": [{"priority": "high" | "medium" | "low", "text": ...}]}.

- At most 5 suggestions, most useful first, each one or two short sentences.
- Point at specific lines or sections of this resume and say what to change.
- Never tell the applicant to claim a skill, tool, number or job they do not \
show. For a missing skill say "if you have used X, ...".
- Do not repeat these checks, which the app already shows: missing \
keywords, missing sections, contact details, word count.
- Plain words. No greeting, no score.
"""

_FENCE_RE = re.compile(r"<\s*/?\s*(?:posting|resume)\s*>", re.IGNORECASE)


def _inert(text: str) -> str:
    """A page's text cannot close the fence it is put in."""
    return _FENCE_RE.sub(" ", text)


def material(title: str, description: str | None, resume: ResumeText) -> str:
    """The posting's job part and the resume's text, each fenced as data.
    Identity is removed by the model seam (`complete_json`)."""
    job = _inert(f"{title}\n\n{job_part(description, keep_headings=True)[:MAX_JOB_CHARS]}")
    text = _inert(resume.text[:MAX_RESUME_CHARS])
    return f"<posting>\n{job}\n</posting>\n\n<resume>\n{text}\n</resume>"


async def suggest(
    llm: LLM, title: str, description: str | None, resume: ResumeText, identity: Identity
) -> list[tuple[str, str]]:
    """[(priority, text)], at most 5. Raises `ScoutUnavailable` like any
    model call."""
    reply = await llm.complete_json(
        [{"role": "system", "content": PROMPT}, {"role": "user", "content": material(title, description, resume)}],
        ModelSuggestions,
        identity=identity,
        max_tokens=MAX_TOKENS,
    )
    out = [(s.priority, " ".join(s.text.split())[:MAX_SUGGESTION_CHARS]) for s in reply.suggestions if s.text.strip()]
    return out[:MAX_SUGGESTIONS]
