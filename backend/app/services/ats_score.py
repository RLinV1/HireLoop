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
    "experience": r"(?:work |professional |relevant |employment )?(?:experience|employment(?: history)?|work history)",
    "education": r"education(?: (?:and|&) (?:training|certifications?))?|academics?",
    "skills": r"(?:technical |core |key )?(?:skills|competencies|technologies|tech stack|tools)"
              r"(?: (?:and|&) (?:tools|technologies|interests|certifications))?",
    "projects": r"(?:personal |academic |selected )?projects",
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
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)")
_BULLET_RE = re.compile(r"^\s*(?:[•·▪◦‣∙●○■□➢➤►▶✓✔*-]|\d+[.)])\s+")
_NUMBER_RE = re.compile(r"\d")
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


def from_upload(raw_text: str | None) -> ResumeText:
    """An upload, from the text read from its file (`resumes.raw_text`)."""
    text = raw_text or ""
    lines = [line.strip() for line in text.splitlines()]
    sections = frozenset(
        name for line in lines if 0 < len(line) <= 40
        for name, pattern in _HEADING_RE.items() if pattern.match(line)
    )
    bullets = tuple(_BULLET_RE.sub("", line) for line in lines if _BULLET_RE.match(line))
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
_EVERYDAY = frozenset(
    ["make", "can", "solid", "spark", "electron", "swift", "express", "rest", "chef", "puppet", "flask", "salt", "ember", "gin", "echo", "jest", "mocha", "ant", "shell", "unity", "access", "outlook", "teams", "office", "notion", "slack", "go", "r", "c", "d", "dart", "rust", "ruby", "pandas", "keras", "next", "nest", "storm", "hive", "pig", "beam", "airflow", "terraform", "vault", "consul", "nomad", "helm", "compose"]
)


# Spellings a posting uses for something else far more often than the
# skill: "send your CV" is a resume, not computer vision.
_AMBIGUOUS = frozenset({"cv"})
# "Spring 2027", "Spring semester": a season, not the Java framework.
_SEASON_RE = re.compile(r"\s*(?:'?\d{2,4}\b|semester|term|break|quarter|internship|co-?op)", re.IGNORECASE)


def _counts(found: str, line: str, start: int) -> bool:
    """Whether a catalog spelling found in a posting's line is the skill."""
    if found.lower() in _AMBIGUOUS:
        return False
    if found.lower() == "spring" and _SEASON_RE.match(line, start + len(found)):
        return False
    spelled = skill_catalog.spelled(found)
    acronym = spelled is not None and spelled.isupper() and len(spelled) <= 5
    if found.lower() in _EVERYDAY or len(found) <= 2 or acronym:
        if spelled != found:
            return False
        if found.lower() in _EVERYDAY or len(found) <= 2:
            return bool(_BULLET_RE.sub("", line[:start]).strip())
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
            if not _counts(found, line, match.start()):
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


def title_words(title: str) -> list[str]:
    """The posting title's words that name the job: "Senior Data Analyst
    II (Remote)" -> ["data", "analyst"]."""
    words = [w.lower().strip(".-") for w in _WORD_RE.findall(re.sub(r"\(.*?\)", " ", title))]
    return list(dict.fromkeys(w for w in words if w and w not in _LEVEL_WORDS and not w.isdigit()))


# --- scoring ----------------------------------------------------------------


def shows(text: str, keyword: str) -> bool:
    """Whether the text shows the keyword or another spelling of it, as a
    whole word or phrase, ignoring case ("React.js" shows "React")."""
    for spelling in skill_catalog.spellings(keyword):
        words = r"[\s-]+".join(re.escape(w) for w in spelling.split())
        if re.search(rf"(?<!\w){words}(?!\w)", text, re.IGNORECASE):
            return True
    return False


def _keywords(resume: ResumeText, keywords: list[Keyword]) -> tuple[Check | None, list[KeywordHit]]:
    ordered = sorted((k for k in keywords if not is_degree(k.keyword)), key=lambda k: k.kind != "required")
    hits = [KeywordHit(k.keyword, k.kind, shows(resume.text, k.keyword)) for k in ordered]
    if not hits:
        return None, hits
    weight = {"required": 2, "preferred": 1}
    total = sum(weight[h.kind] for h in hits)
    got = sum(weight[h.kind] for h in hits if h.found)
    found = sum(h.found for h in hits)
    return Check("keywords", "Keyword Match", MAX["keywords"] * got / total, MAX["keywords"],
                 f"{found} of {len(hits)} keywords from the posting"), hits


def _title(resume: ResumeText, title: str) -> Check | None:
    words = title_words(title)
    if not words:
        return None
    phrase = r"\s+".join(re.escape(w) for w in words)
    if re.search(rf"(?<!\w){phrase}(?!\w)", resume.text, re.IGNORECASE):
        share, detail = 1.0, f'Your resume says "{" ".join(words)}"'
    else:
        found = [w for w in words if re.search(rf"(?<!\w){re.escape(w)}(?!\w)", resume.text, re.IGNORECASE)]
        share = 0.7 * len(found) / len(words)
        detail = f"{len(found)} of {len(words)} words of the job title"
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
    share = sum(bool(_NUMBER_RE.search(b)) for b in resume.bullets) / len(resume.bullets)
    return Check("impact", "Measurable Results", MAX["impact"] * min(1.0, share / IMPACT_TARGET), MAX["impact"],
                 f"{round(share * 100)}% of bullets have a number")


def _suggestions(resume: ResumeText, checks: dict[str, Check], hits: list[KeywordHit], title: str) -> list[Suggestion]:
    out: list[Suggestion] = []
    if (c := checks.get("parsing")) and c.points == 0:
        out.append(Suggestion("high", "A hiring system can't read text from this file. Upload a PDF made from a "
                              "text document, not a scan or image, or build one in HireLoop."))
    missing_required = [h.keyword for h in hits if h.kind == "required" and not h.found]
    missing_preferred = [h.keyword for h in hits if h.kind == "preferred" and not h.found]
    if missing_required:
        them = "it" if len(missing_required) == 1 else "them"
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


def _list(items: list[str]) -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def score(resume: ResumeText, title: str, keywords: list[Keyword]) -> Report:
    """The report for this resume against a posting with this title and
    these keywords (`cached` or `posting_keywords`)."""
    keyword_check, hits = _keywords(resume, keywords)
    found = [keyword_check, _title(resume, title), _sections(resume), _parsing(resume), _impact(resume)]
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
        suggestions=tuple(_suggestions(resume, checks, hits, title)),
    )
