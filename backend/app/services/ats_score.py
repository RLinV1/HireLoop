"""
The ATS score: how well one resume reads to a hiring system's resume screen
for one job posting, 0 to 100, with the checks behind it and what to fix.

Pure functions, no database and no model. The same resume and posting always
get the same score, so a student can change one thing and see what it did.
The model may only add suggestions and better keywords (`routers/ats_score.py`
with `refine`); it never sets the number. Design: `docs/ats_score.md`.

A resume reaches this as a `ResumeText`: a built resume from its view and the
header it prints (`from_view`), an upload from the text read from its file
(`from_upload`). The resume parser is not used: this reads the text as a
hiring system's screen would, by plain headings and words.

The checks and their points (`MAX`):

- keywords (45): the posting's keywords the resume shows, required ones
  counting twice. Keywords are the model's cached reading when the posting
  has one (`services/keywords.cached`), else `posting_keywords`: the skills
  catalog's names found in the posting's job part.
- title (10): the words of the posting's title, without level words, that
  the resume shows.
- sections (20): an email, a phone, and Experience, Education and Skills.
- parsing (15): readable text, a usual length, no broken characters, dates.
- impact (10): the share of bullets with a number in them.

A check that cannot apply (no keywords found) is left out and the score is
over the rest, so a posting with no known skills does not sink every resume.
"""

import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Literal

from app.schemas.keywords import Keyword
from app.services import skill_catalog
from app.services.keywords import is_degree, resume_case
from app.services.matching.embeddings import job_part
from app.services.skill_catalog import shows

MAX = {"keywords": 45, "title": 10, "sections": 20, "parsing": 15, "impact": 10}
# At most this many keywords from the catalog scan, most mentioned first.
MAX_KEYWORDS = 25
# The share of bullets with a number that earns every impact point.
IMPACT_TARGET = 0.4
# A one-page resume is about 350-700 words; past these it reads thin or long.
WORDS_LOW, WORDS_HIGH = 250, 1000

Priority = Literal["high", "medium", "low"]


@dataclass(frozen=True)
class ResumeText:
    """What a resume shows, as a hiring system reads it."""

    text: str
    sections: frozenset[str]  # of SECTION_NAMES' keys
    has_email: bool
    has_phone: bool
    bullets: tuple[str, ...]
    kind: Literal["built", "uploaded"]


@dataclass(frozen=True)
class Check:
    id: str
    label: str
    points: float
    max: int
    detail: str


@dataclass(frozen=True)
class KeywordHit:
    keyword: str
    kind: Literal["required", "preferred"]
    found: bool


@dataclass(frozen=True)
class Suggestion:
    priority: Priority
    text: str


@dataclass(frozen=True)
class Report:
    score: int
    checks: tuple[Check, ...]
    keywords: tuple[KeywordHit, ...]
    suggestions: tuple[Suggestion, ...] = field(default=())


# Headings a hiring system files a resume's parts under. Matched on a line
# alone, so "Experience with Python" in a bullet is no heading.
SECTION_NAMES = {
    "experience": r"(?:(?:work|professional|relevant|employment|research|internship|industry|technical|engineering|teaching"
                  r"|leadership|clinical|related|additional) )?(?:experiences?|employment(?: history)?|work history)|internships?",
    "education": r"education(?: (?:and|&) (?:training|certifications?))?|academics?",
    "skills": r"(?:technical |core |key )?(?:skills|competencies|proficiencies|technologies|tech stack|tools)|programming languages"
              r"(?: (?:and|&) (?:tools|technologies|interests|certifications))?",
    "projects": r"(?:(?:personal|academic|selected|technical|side|course|engineering|software|research|key|relevant) )?projects",
    "summary": r"summary|profile|objective|about(?: me)?|professional summary",
}
_HEADING_RE = {
    name: re.compile(rf"^\W*(?:{pattern})\W*$", re.IGNORECASE) for name, pattern in SECTION_NAMES.items()
}
# The fixed sections a built resume's view uses, by their keys.
_VIEW_SECTIONS = {"experience": "experience", "education": "education", "projects": "projects"}

_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_URL_RE = re.compile(r"(?:https?://)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?:/[\w./%-]*)?", re.IGNORECASE)
# (?<!\d) and the email/URL strip in from_upload keep a long digit run, such
# as the one in jordan.rivera.1797067080756@example.com, from reading as a
# phone, as in resume_contact.py (2026-12-12).
_PHONE_RE = re.compile(r"(?<!\d)\+\d{1,3}(?:[\s.()-]*\d){7,12}(?!\d)|(?<!\d)(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)")
_BULLET_RE = re.compile(r"^\s*(?:[•·▪◦‣∙●○■□➢➤►▶✓✔*-]|\d+[.)])\s+")
_VERSION_RE = re.compile(
    r"\b[A-Za-z]+\d[\w.]*|\b[A-Z][A-Za-z]*-\d[\w.]*|\b\d+D\b"
    r"|(?<![$€£\d,.])\b(?:19|20)\d{2}\b(?![%+,.]?\d|[%+]|\s+[a-z]+s\b)")
_AFTER_NAME_RE = re.compile(r"([A-Za-z][\w+#.]*)\s+v?\d+(?:\.\d+)*(?![\w%+,]|\s+[a-z]+s\b)")
_MEASURE_RE = re.compile(
    r"\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?|twenty|thirty|forty|fifty|sixty"
    r"|seventy|eighty|ninety|hundreds?|thousands?|millions?|doubl(?:ed|ing)|tripl(?:ed|ing)|quadrupled|halved|half)\b",
    re.IGNORECASE)
_MONTHS = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?"
_DATE_RE = re.compile(
    rf"\b{_MONTHS}\s+\d{{4}}\b|\b\d{{1,2}}/\d{{4}}\b|\b(?:19|20)\d{{2}}\s*[-–—]\s*(?:(?:19|20)\d{{2}}|present|current)\b",
    re.IGNORECASE,
)
# Characters a PDF's text layer holds when its fonts lost their mapping:
# the replacement character, private-use glyphs and control codes.
_BROKEN_RE = re.compile(r"[�-\x00-\x08\x0b\x0c\x0e-\x1f]")
_WORD_RE = re.compile(r"\w[\w'+#.-]*")

# Title words that say the level, not the job: a "Senior Data Analyst"
# posting asks for a data analyst.
_LEVEL_WORDS = frozenset(
    ["senior", "sr", "jr", "junior", "lead", "principal", "staff", "head", "chief", "associate", "entry", "level", "mid", "i", "ii", "iii", "iv", "v", "intern", "internship", "co-op", "coop", "new", "grad", "graduate", "summer", "fall", "spring", "winter", "2025", "2026", "2027", "2028", "remote", "hybrid", "onsite", "contract", "temporary", "part-time", "full-time", "the", "a", "an", "and", "of", "for", "in", "to", "with", "at"]
)

_PREFERRED_RE = re.compile(
    r"\b(?:preferred|nice[- ]to[- ]have|a plus|bonus|ideally|desired|good to have)\b", re.IGNORECASE)


# --- reading a resume -------------------------------------------------------


def _headed(line: str) -> set[str]:
    if re.fullmatch(r"\W*(?:\w ){3,}\w\W*", line):
        line = line.replace(" ", "")
    whole = {name for name, pattern in _HEADING_RE.items() if pattern.match(line)}
    if whole:
        return whole
    parts = re.split(r"\s*(?:&|\band\b)\s*", line, flags=re.IGNORECASE)
    if len(parts) != 2 or not line[:1].isupper() or line.endswith(".") or any(len(p.split()) > 3 for p in parts):
        return set()
    return {name for part in parts for name, pattern in _HEADING_RE.items() if pattern.match(part)}


_WRAPPED_RE = re.compile(r"[a-z(%$+&]|\d")


def _bullet_lines(lines: list[str]) -> tuple[str, ...]:
    bullets: list[str] = []
    in_bullet = False
    for line in lines:
        if _BULLET_RE.match(line):
            bullets.append(_BULLET_RE.sub("", line))
            in_bullet = True
        elif in_bullet and _WRAPPED_RE.match(line) and not _headed(line) and not _DATE_RE.search(line):
            bullets[-1] += " " + line
        else:
            in_bullet = False
    return tuple(bullets)


def _measured(bullet: str) -> bool:
    text = _VERSION_RE.sub(" ", bullet)
    text = _AFTER_NAME_RE.sub(lambda m: " " if skill_catalog.spelled(m[1]) else m[0], text)
    return bool(_MEASURE_RE.search(text))


def from_upload(raw_text: str | None) -> ResumeText:
    """An upload, from the text read from its file (`resumes.raw_text`)."""
    text = raw_text or ""
    lines = [line.strip() for line in text.splitlines()]
    sections = frozenset(
        name for line in lines if 0 < len(line) <= 40 for name in _headed(line)
    )
    bullets = _bullet_lines(lines)
    if not bullets:
        # Some PDFs drop the bullet glyph: a long line that starts with a
        # capital word is the next best sign of one.
        bullets = tuple(line for line in lines if len(line.split()) >= 8)
    return ResumeText(
        text=text,
        sections=sections,
        has_email=bool(_EMAIL_RE.search(text)),
        has_phone=bool(_PHONE_RE.search(_URL_RE.sub(" ", _EMAIL_RE.sub(" ", text)))),
        bullets=bullets,
        kind="uploaded",
    )


def from_view(view, *, email: str | None, phone: str | None, headline: Iterable[str] = ()) -> ResumeText:
    """A built resume: what its view shows and the header it prints. `view`
    is a `services.resume_view.ResumeView`."""
    parts: list[str] = [*headline]
    sections: set[str] = set()
    bullets: list[str] = []
    for section in view.sections:
        if not section.entries:
            continue
        sections.add(_VIEW_SECTIONS.get(section.section, section.section))
        parts.append(section.label or section.section.title())
        for e in section.entries:
            parts += [e.title, e.organization, e.location, e.degree, e.field_of_study,
                      e.honors, e.issuer, *e.coursework, *e.tools]
            if e.start_month or e.end_month or e.award_date:
                parts.append("2000")  # a printed date; the template always prints one
            bullets += [b.text for b in e.bullets]
    if view.skills:
        sections.add("skills")
        parts += [s.name for s in view.skills]
    parts += bullets
    return ResumeText(
        text="\n".join(p for p in parts if p),
        sections=frozenset(sections),
        has_email=bool(email),
        has_phone=bool(phone),
        bullets=tuple(bullets),
        kind="built",
    )


# --- reading a posting -------------------------------------------------------


def _catalog_pattern() -> re.Pattern[str]:
    global _PATTERN
    if _PATTERN is None:
        spellings = {
            s for name in skill_catalog._spellings()
            if not skill_catalog.is_spoken_language(name)
            for s in skill_catalog.spellings(name)
        }
        alternatives = "|".join(re.escape(s) for s in sorted(spellings, key=len, reverse=True))
        _PATTERN = re.compile(rf"(?<![\w.+#-])(?:{alternatives})(?![\w+#]|\.\w)", re.IGNORECASE)
    return _PATTERN


_PATTERN: re.Pattern[str] | None = None


_HEADING_WORDS_RE = re.compile(
    r"\b(?:qualifications?|requirements?|preferred|nice to have|bonus|responsibilities|about|benefits|"
    r"what you|who you|skills|experience|you have|you bring|we offer|the role|perks)\b",
    re.IGNORECASE,
)


def _is_heading(line: str) -> bool:
    """A line that starts a part of the posting: short, no bullet, and ending
    in a colon or naming a usual part ("Preferred Qualifications")."""
    if len(line) > 60 or _BULLET_RE.match(line) or line.endswith("."):
        return False
    return line.endswith(":") or (len(line.split()) <= 6 and bool(_HEADING_WORDS_RE.search(line)))


# Skills that are also everyday words: each counts only in the catalog's
# own case and not as a line's first word, so "make sure", "you can",
# "a solid grasp" and "Go to market" are no skills.
_EVERYDAY = skill_catalog.EVERYDAY | {
    "pandas", "keras", "airflow", "terraform", "word", "documentation", "monitoring"}


def _counts(line: str, start: int, end: int) -> bool:
    """Whether a catalog spelling found in a posting's line is the skill."""
    found = line[start:end]
    spelled = skill_catalog.spelled(found)
    if not skill_catalog.means_skill(line, start, end, spelled or found):
        return False
    everyday = found.lower() in _EVERYDAY or len(found) <= 2
    acronym = spelled is not None and spelled.isupper() and len(spelled) <= 5
    if (everyday or acronym) and spelled != found:
        return False
    if everyday:
        return bool(_BULLET_RE.sub("", line[:start]).strip()) or skill_catalog.listed(line, start, end)
    return True


def posting_keywords(title: str, description: str | None, company: str | None = None) -> list[Keyword]:
    """The skills catalog's names in the posting's title and job part, with
    no model: "preferred" when the line or its heading says preferred, a
    plus or nice to have, else "required". Most mentioned first, then first
    seen. A short spelling ("Go", "R", "C") counts only in the catalog's
    own case, so "go to market" is no Go. The company's own name is no skill
    ("Acme Robotics" is no Robotics)."""
    pattern = _catalog_pattern()
    own_name = re.compile(re.escape(company.strip()), re.IGNORECASE) if company and company.strip() else None
    counts: dict[str, int] = {}
    kinds: dict[str, str] = {}
    order: list[str] = []
    shown: dict[str, str] = {}  # the name as the posting first spells it ("AWS")
    section_preferred = False
    for raw in [title, *job_part(description, keep_headings=True).splitlines()]:
        line = raw.strip()
        if not line:
            continue
        if own_name:
            line = own_name.sub(" ", line)
        if _is_heading(line):
            section_preferred = bool(_PREFERRED_RE.search(line))
        preferred = section_preferred or bool(_PREFERRED_RE.search(line))
        for match in pattern.finditer(line):
            found = match[0]
            if not _counts(line, match.start(), match.end()):
                continue
            name = skill_catalog.canonical(found)
            if not name or is_degree(name):
                continue
            shown.setdefault(name, skill_catalog.spelled(found) or resume_case(found))
            if name not in counts:
                order.append(name)
                counts[name] = 0
                kinds[name] = "preferred" if preferred else "required"
            elif not preferred:
                kinds[name] = "required"
            counts[name] += 1
    ranked = sorted(order, key=lambda n: (-counts[n], order.index(n)))[:MAX_KEYWORDS]
    return [Keyword(keyword=shown[n], kind=kinds[n]) for n in ranked]


_OR_RE = re.compile(r"\s*(?:,\s*(?:(?:and/)?or\s+)?|\s(?:and/)?or\s+)(?:(?:Microsoft|MS|Apache|Amazon|Google|Adobe)\s+)?",
                    re.IGNORECASE)
_OR_WORD_RE = re.compile(r"\bor\b", re.IGNORECASE)
_OR_OTHERS_RE = re.compile(r"\s*,?\s*(?:and/)?or\s+(?:an)?(?:other|equivalent|similar|a similar)\b", re.IGNORECASE)


def alternatives(description: str | None) -> list[frozenset[str]]:
    groups: list[frozenset[str]] = []
    alone: set[str] = set()
    for line in job_part(description, keep_headings=True).splitlines():
        named = [(m, skill_catalog.canonical(m[0])) for m in _catalog_pattern().finditer(line)
                 if _counts(line, m.start(), m.end())]
        run: list[str] = []
        joined = False
        for i, (match, name) in enumerate(named):
            run.append(name)
            gap = line[match.end():named[i + 1][0].start()] if i + 1 < len(named) else ""
            if gap and _OR_RE.fullmatch(gap):
                joined = joined or bool(_OR_WORD_RE.search(gap))
                continue
            joined = joined or bool(_OR_OTHERS_RE.match(line[match.end():]))
            if joined and len(set(run)) > 1:
                groups.append(frozenset(run))
            else:
                alone.update(run)
            run, joined = [], False
    return [group for group in groups if not group & alone]


_PLACE_END_RE = re.compile(r"[A-Z]{2}|USA|United States|Canada")
_SAME_WORD = {"engineering": "engineer", "engineers": "engineer", "development": "developer", "developers": "developer",
              "analysts": "analyst", "designers": "designer", "scientists": "scientist", "managers": "manager"}
_JOINED_RE = re.compile(r"\b(back|front|full)[\s-]+(end|stack)\b", re.IGNORECASE)


def _job_words(text: str) -> list[str]:
    words = [w.lower().strip(".-") for w in _WORD_RE.findall(_JOINED_RE.sub(r"\1\2", text))]
    return [_SAME_WORD.get(w, w) for w in words if w]


def _title_parts(title: str) -> list[list[str]]:
    plain = re.sub(r"\(.*?\)|\bclass of \d{4}", " ", title, flags=re.IGNORECASE)
    parts = [p.strip() for p in re.split(r"[,|–—]|\s-\s", plain)]
    for i, part in enumerate(parts):
        if i and _PLACE_END_RE.fullmatch(part):
            parts[i] = ""
            if i > 1:
                parts[i - 1] = ""
    found = []
    for part in parts:
        words = [w.lower().strip(".-") for w in _WORD_RE.findall(part)]
        if kept := [w for w in words if w and w not in _LEVEL_WORDS and not w.isdigit()]:
            found.append(kept)
    return found


def title_words(title: str) -> list[str]:
    """The posting title's words that name the job: "Senior Data Analyst
    II (Remote)" -> ["data", "analyst"]."""
    return list(dict.fromkeys(w for part in _title_parts(title) for w in part))


# --- scoring ----------------------------------------------------------------


def _choices(hits: list[KeywordHit], either: Iterable[frozenset[str]]) -> tuple[list[KeywordHit], list[list[KeywordHit]]]:
    dropped: set[str] = set()
    open_choices: list[list[KeywordHit]] = []
    taken: set[str] = set()
    for group in either:
        members = [h for h in hits if h.keyword not in taken and skill_catalog.canonical(h.keyword) in group]
        if len(members) < 2:
            continue
        taken |= {h.keyword for h in members}
        if any(h.found for h in members):
            dropped |= {h.keyword for h in members if not h.found}
        else:
            open_choices.append(members)
    return [h for h in hits if h.keyword not in dropped], open_choices


def _keywords(hits: list[KeywordHit], open_choices: list[list[KeywordHit]]) -> Check | None:
    if not hits:
        return None
    share = {h.keyword: 1 / len(group) for group in open_choices for h in group}
    weight = {"required": 2, "preferred": 1}
    total = sum(weight[h.kind] * share.get(h.keyword, 1) for h in hits)
    got = sum(weight[h.kind] for h in hits if h.found)
    found = sum(h.found for h in hits)
    return Check("keywords", "Keyword Match", MAX["keywords"] * got / total, MAX["keywords"],
                 f"{found} of {len(hits)} keywords from the posting")


def _title(resume: ResumeText, title: str) -> Check | None:
    words = title_words(title)
    if not words:
        return None
    lines = [f" {' '.join(_job_words(line))} " for line in resume.text.splitlines()]
    wanted = list(dict.fromkeys(_job_words(" ".join(words))))
    found = [w for w in wanted if any(f" {w} " in line for line in lines)]
    phrase = _job_words(" ".join(_title_parts(title)[0]))
    whole = any(f" {' '.join(phrase)} " in line for line in lines)
    share = 0.7 * len(found) / len(wanted) + (0.3 if whole else 0)
    if whole and len(found) == len(wanted):
        share, detail = 1.0, f'Your resume names the job, "{" ".join(words)}"'
    else:
        detail = f"{len(found)} of {len(wanted)} words of the job title"
    return Check("title", "Job Title", MAX["title"] * share, MAX["title"], detail)


def _sections(resume: ResumeText) -> Check:
    parts = {
        "email": (4, resume.has_email),
        "phone": (2, resume.has_phone),
        "experience": (6, "experience" in resume.sections),
        "education": (4, "education" in resume.sections),
        "skills": (4, "skills" in resume.sections),
    }
    points = sum(p for p, ok in parts.values() if ok)
    if not parts["experience"][1] and "projects" in resume.sections:
        points += 3  # a student's projects stand in for half of it
    missing = [name.title() for name, (_, ok) in parts.items() if not ok]
    detail = "All found" if not missing else "Missing: " + ", ".join(missing)
    return Check("sections", "Sections and Contact", points, MAX["sections"], detail)


def _parsing(resume: ResumeText) -> Check:
    words = len(_WORD_RE.findall(resume.text))
    broken = len(_BROKEN_RE.findall(resume.text))
    points = 0.0
    notes: list[str] = []
    if words >= 150:
        points += 5
    else:
        notes.append("little readable text")
    if WORDS_LOW <= words <= WORDS_HIGH:
        points += 4
    elif words:
        points += 2
        notes.append(f"{words} words")
    if broken <= max(2, len(resume.text) // 500):
        points += 3
    else:
        notes.append("broken characters")
    if resume.kind == "built" or len(_DATE_RE.findall(resume.text)) >= 2:
        points += 3
    else:
        notes.append("no dates found")
    if words < 50:
        points = 0.0  # nothing a hiring system can read
    return Check("parsing", "Readable by a Hiring System", points, MAX["parsing"],
                 "Reads cleanly" if not notes else "; ".join(notes).capitalize())


def _impact(resume: ResumeText) -> Check | None:
    if not resume.bullets:
        return Check("impact", "Measurable Results", 0, MAX["impact"], "No bullet points found")
    share = sum(_measured(b) for b in resume.bullets) / len(resume.bullets)
    return Check("impact", "Measurable Results", MAX["impact"] * min(1.0, share / IMPACT_TARGET), MAX["impact"],
                 f"{round(share * 100)}% of bullets have a number")


def _suggestions(resume: ResumeText, checks: dict[str, Check], hits: list[KeywordHit], title: str,
                 open_choices: list[list[KeywordHit]]) -> list[Suggestion]:
    out: list[Suggestion] = []
    if (c := checks.get("parsing")) and c.points == 0:
        out.append(Suggestion("high", "A hiring system can't read text from this file. Upload a PDF made from a "
                              "text document, not a scan or image, or build one in HireLoop."))
    missing_required = _missing(hits, open_choices, "required")
    missing_preferred = _missing(hits, open_choices, "preferred")
    if missing_required:
        them = "it" if len(missing_required) == 1 and not missing_required[0].startswith("one of ") else "them"
        out.append(Suggestion("high", "The posting asks for " + _list(missing_required[:6]) + f". If you have used "
                              f"{them}, name {them} in your Skills and in the bullet where you used {them}."))
    if missing_preferred:
        out.append(Suggestion("medium", "Nice to have and missing: " + _list(missing_preferred[:5])
                              + ". Add any you really have."))
    if (c := checks.get("title")) and c.points < c.max:
        out.append(Suggestion("medium", f'Use the words "{" ".join(title_words(title))}" where they are true, '
                              "such as in a summary line or a matching past role."))
    if not resume.has_email:
        out.append(Suggestion("high", "Add your email to the top of the resume."))
    if not resume.has_phone:
        out.append(Suggestion("medium", "Add a phone number to the top of the resume."))
    for name, label in (("experience", "Experience"), ("education", "Education"), ("skills", "Skills")):
        if name not in resume.sections:
            hint = " A hiring system looks for these plain headings." if resume.kind == "uploaded" else ""
            out.append(Suggestion("high" if name != "skills" else "medium",
                                  f"Add a section headed {label}.{hint}"))
    if (c := checks.get("parsing")) and 0 < c.points < c.max:
        words = len(_WORD_RE.findall(resume.text))
        if words > WORDS_HIGH:
            out.append(Suggestion("low", f"At {words} words the resume runs long. Cut older or weaker bullets."))
        elif words < WORDS_LOW:
            out.append(Suggestion("medium", f"At {words} words the resume is thin. Add bullets on what you did."))
        if "broken characters" in c.detail.lower():
            out.append(Suggestion("high", "Some text comes out as broken characters. Use standard fonts and "
                                  "export the PDF again."))
        if "no dates" in c.detail.lower():
            out.append(Suggestion("medium", 'Give each role its dates, such as "Jun 2024 - Aug 2025".'))
    if (c := checks.get("impact")) and c.points < c.max * 0.75:
        out.append(Suggestion("low", "Add numbers to more bullets: how many, how much, how fast."))
    return out


def _missing(hits: list[KeywordHit], open_choices: list[list[KeywordHit]], kind: str) -> list[str]:
    choice = {h.keyword: group for group in open_choices for h in group}
    names = [
        "one of " + _list([h.keyword for h in choice[hit.keyword]], "or") if hit.keyword in choice else hit.keyword
        for hit in hits if hit.kind == kind and not hit.found
    ]
    return list(dict.fromkeys(names))


def _list(items: list[str], word: str = "and") -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + f" {word} " + items[-1]


def score(
    resume: ResumeText, title: str, keywords: list[Keyword], either: Iterable[frozenset[str]] = (),
) -> Report:
    """The report for this resume against a posting with this title and
    these keywords (`cached` or `posting_keywords`). Of the skills in one
    `either` group (`alternatives`), the posting asks for any one."""
    ordered = sorted((k for k in keywords if not is_degree(k.keyword)), key=lambda k: k.kind != "required")
    hits, open_choices = _choices([KeywordHit(k.keyword, k.kind, shows(resume.text, k.keyword)) for k in ordered], either)
    found = [_keywords(hits, open_choices), _title(resume, title), _sections(resume), _parsing(resume), _impact(resume)]
    checks = {c.id: c for c in found if c is not None}
    total = sum(c.max for c in checks.values())
    value = round(100 * sum(c.points for c in checks.values()) / total)
    if checks["parsing"].points == 0:
        value = min(value, 10)
    rounded = tuple(Check(c.id, c.label, round(c.points, 1), c.max, c.detail) for c in checks.values())
    return Report(
        score=max(0, min(100, value)),
        checks=rounded,
        keywords=tuple(hits),
        suggestions=tuple(_suggestions(resume, checks, hits, title, open_choices)),
    )
