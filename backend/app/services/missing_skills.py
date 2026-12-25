from collections import Counter, defaultdict
from collections.abc import Iterable

from app.models.jobs import Job_Post
from app.schemas.bank import MissingSkill, MissingSkills, SavedJob
from app.services import keywords, skill_catalog
from app.services.ats_score import shows

MOST = 10
FEWEST_JOBS = 2


def count(saved: Iterable[tuple[Job_Post, str, str | None]], experiences: str) -> MissingSkills:
    jobs: dict[str, list[SavedJob]] = defaultdict(list)
    spellings: dict[str, Counter[str]] = defaultdict(Counter)
    total = read = 0
    for posting, title, company in saved:
        total += 1
        found = keywords.cached(posting)
        if found is None:
            continue
        read += 1
        names = {}
        for word in (k.keyword for k in found):
            skill = skill_catalog.canonical(word)
            if skill and not keywords.is_degree(word) and not skill_catalog.is_spoken_language(word):
                names.setdefault(skill, word)
        for skill, word in names.items():
            jobs[skill].append(SavedJob(id=posting.id, title=title, company=company))
            spellings[skill][word] += 1
    often = [skill for skill in jobs if len(jobs[skill]) >= FEWEST_JOBS and not _shown(experiences, skill)]
    often.sort(key=lambda skill: (-len(jobs[skill]), skill.casefold()))
    return MissingSkills(
        saved_jobs=total,
        read_jobs=read,
        skills=[MissingSkill(name=spellings[s].most_common(1)[0][0], jobs=jobs[s]) for s in often[:MOST]],
    )


def _shown(experiences: str, skill: str) -> bool:
    return shows(experiences, skill) or all(shows(experiences, part) for part in skill.split("/"))
