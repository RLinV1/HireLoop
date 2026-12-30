"""
The skills catalog (KAN-369): which names count as a skill when a resume
reading or Tailor adds one to the bank. The list is data/skills.txt, one
skill a line with its other spellings; a name is a skill only when it is one
of them. Soft skills, degrees and vague phrases ("AI tools") are not lines,
so they never reach a bank on their own. A skill the student types is not
checked: what they type is theirs.

Matching (`key`) ignores case, spaces, hyphens and underscores, a ".js"
ending and one final plural "s" (not "ss"), so "ReactJS", "React.js" and
"react", or "REST API" and "REST APIs", are one skill. The student's own
spelling is kept; the catalog only says yes or no, and which names are the
same skill. A bracketed flavour or skills joined by a slash count too (see
`canonical`).
"""

import functools
import re
from pathlib import Path

_FILE = Path(__file__).resolve().parents[2] / "data" / "skills.txt"
_JS_RE = re.compile(r"(?<=[a-z0-9])[.\s]?js$")
_GAP_RE = re.compile(r"[\s\-_]+")


def key(name: str) -> str:
    """The name as the catalog compares it."""
    text = " ".join(name.lower().split())
    text = _JS_RE.sub("", text)
    text = _GAP_RE.sub("", text)
    if len(text) >= 4 and text.endswith("s") and not text.endswith("ss"):
        text = text[:-1]
    return text


@functools.cache
def _catalog() -> dict[str, str]:
    """Every spelling's key -> the line's first name."""
    names: dict[str, str] = {}
    for line in _FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        spellings = [s.strip() for s in line.split("|") if s.strip()]
        for spelling in spellings:
            names.setdefault(key(spelling), spellings[0])
    return names


@functools.cache
def _spellings() -> dict[str, tuple[str, ...]]:
    """Each line's first name -> every spelling on its line."""
    lines: dict[str, tuple[str, ...]] = {}
    for line in _FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        spellings = tuple(s.strip() for s in line.split("|") if s.strip())
        if spellings:
            lines.setdefault(spellings[0], spellings)
    return lines


@functools.cache
def _cases() -> dict[str, str]:
    """Every spelling in lower case -> the spelling as the catalog writes it."""
    cases: dict[str, str] = {}
    for spellings_ in _spellings().values():
        for spelling in spellings_:
            cases.setdefault(spelling.lower(), spelling)
    return cases


def spelled(name: str) -> str | None:
    """The catalog's own spelling of exactly this name, case aside ("numpy"
    -> "NumPy", "grpc" -> "gRPC"), or None. Never another name for it."""
    return _cases().get(" ".join(name.lower().split()))


def spellings(name: str) -> tuple[str, ...]:
    """The name and every other spelling of it the catalog knows ("React",
    "ReactJS", "React.js"), for a check that looks for the skill in text.
    A name the catalog lacks is its only spelling."""
    found = canonical(name)
    return tuple(dict.fromkeys((name, *_spellings().get(found or "", ()))))


_FLAVOUR_RE = re.compile(r"^(.+?)\s*\(([^()]*)\)$")
_JOINED_RE = re.compile(r"\s*(?:/|,|&)\s*")


def canonical(name: str) -> str | None:
    """The catalog's name for this skill, or None when it is not one.

    A skill with its flavour in brackets ("SQL (Postgres)") is the skill
    outside them; skills joined by a slash, comma or "&" ("HTML/CSS") are a
    skill when every part is one ("C/C++" is its own line, so it matches
    whole first).
    """
    if not name or not name.strip():
        return None
    found = _catalog().get(key(name))
    if found:
        return found
    flavour = _FLAVOUR_RE.match(name.strip())
    if flavour:
        return canonical(flavour.group(1))
    parts = [p for p in _JOINED_RE.split(name.strip()) if p]
    if len(parts) > 1:
        names = [_catalog().get(key(p)) for p in parts]
        if all(names):
            return "/".join(names)
    return None


def is_skill(name: str) -> bool:
    return canonical(name) is not None


@functools.cache
def _spoken() -> frozenset[str]:
    """The first names of the lines under "# Spoken languages"."""
    names: set[str] = set()
    group = ""
    for line in _FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line.startswith("#"):
            group = line.lstrip("# ").lower()
        elif line and group == "spoken languages":
            names.add(line.split("|")[0].strip())
    return frozenset(names)


def is_spoken_language(name: str) -> bool:
    """Whether a name is a spoken language ("English (fluent)", "ASL"): a
    resume's are a Languages section of their own, never skills (the
    user's rule for the reading, 2026-12-01). The catalog keeps them as
    lines so a posting's "Spanish" still spells and matches as a keyword."""
    return canonical(name) in _spoken()


def spoken_spellings() -> tuple[str, ...]:
    """Every spelling of a spoken language, longest first, for a pattern."""
    found = [s for name in _spoken() for s in _spellings().get(name, (name,))]
    return tuple(sorted(found, key=len, reverse=True))


EVERYDAY = frozenset(
    ["make", "can", "solid", "spark", "electron", "swift", "express", "rest", "chef", "puppet", "flask", "salt", "ember", "gin", "echo", "jest", "mocha", "ant", "shell", "unity", "access", "outlook", "teams", "office", "notion", "slack", "go", "r", "c", "d", "dart", "rust", "ruby", "next", "nest", "storm", "hive", "pig", "beam", "vault", "consul", "nomad", "helm", "compose", "less", "assembly", "spring"]
)
_AMBIGUOUS = frozenset({"cv"})
_SEASONS = r"(?:summer|fall|autumn|winter)"
_SEASON_BEFORE_RE = re.compile(rf"\b{_SEASONS}\s*(?:[-/,&]|or|and)\s*$", re.IGNORECASE)
_WORD_AFTER = r"[\s-]+(?!(?:and|or|for)\b)\w"
_NOT_THE_SKILL = {
    name: re.compile(after, re.IGNORECASE)
    for name, after in {
        "go": r"[\s-]+(?:to|beyond|live|above|further|the|with|through|on)\b",
        "make": _WORD_AFTER,
        "less": _WORD_AFTER,
        "assembly": _WORD_AFTER,
        "word": r"\s+of\b",
        "networking": r"\s+(?:events?|opportunit\w+|sessions?|lunch\w*)\b",
        "ts": r"\s*/\s*SCI\b|\s+clearance\b",
        "r": r"\s*&\s*D\b",
        "spring": r"\s*(?:'?\d{2,4}\b|semester|term|break|quarter|season|internship|co-?op)"
                  rf"|\s*(?:[-/,&]|or|and)\s*{_SEASONS}\b",
    }.items()
}
_EXCEL_VERB_RE = re.compile(r"\s+(?:at|in)\b")
_LIST_BEFORE_RE = re.compile(r"(?:^|[,|/;:(•·*-])\s*$")
_LIST_AFTER_RE = re.compile(r"\s*(?:$|[,|/;)•·])")


def listed(line: str, start: int, end: int) -> bool:
    return bool(_LIST_BEFORE_RE.search(line[:start]) and _LIST_AFTER_RE.match(line[end:]))


def means_skill(line: str, start: int, end: int, name: str) -> bool:
    found, before, after = line[start:end], line[:start], line[end:]
    low = found.lower()
    if low in _AMBIGUOUS or len(found) == 1 and (before.endswith("&") or after.startswith("&")):
        return False
    if low in _NOT_THE_SKILL and _NOT_THE_SKILL[low].match(after):
        return False
    if low == "spring" and _SEASON_BEFORE_RE.search(before) or found == "excel" and _EXCEL_VERB_RE.match(after):
        return False
    if low in EVERYDAY or len(found) <= 2:
        return found in (spelled(found) or name, found.upper()) or listed(line, start, end)
    return True


@functools.cache
def _name_patterns(keyword: str) -> tuple[tuple[str, re.Pattern[str]], ...]:
    out = []
    for spelling in spellings(keyword):
        words = r"[\s-]+".join(re.escape(w) for w in spelling.split())
        after = r"(?![\w+#])" if spelling[-1:].isalnum() else r"(?![^\W\d]|[+#])"
        out.append((spelling, re.compile(rf"(?<!\w){words}{after}", re.IGNORECASE)))
    return tuple(out)


def shows(text: str, keyword: str) -> bool:
    for spelling, pattern in _name_patterns(keyword):
        for match in pattern.finditer(text):
            start = text.rfind("\n", 0, match.start()) + 1
            end = text.find("\n", match.end())
            line = text[start:] if end < 0 else text[start:end]
            if means_skill(line, match.start() - start, match.end() - start, spelling):
                return True
    parts = [part.strip() for part in keyword.split("/")]
    return len(parts) > 1 and all(parts) and all(shows(text, part) for part in parts)
