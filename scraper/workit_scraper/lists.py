"""Early-career job postings for every major straight from two sets of public
GitHub lists: Simplify's and Jobright's.

Board reads (`providers`) only reach companies in `boards.csv` on a hiring
system HireLoop can read. These lists also name postings on company sites
(Amazon, Apple, Microsoft) and boards not yet in the catalog, so the stack's
`jobs` service adds what they list as postings of their own, marked with their
source (`backend/app/scraper/lists.py`). A posting a board read already found
wins over the same posting from a list.

- **Simplify** publishes each list as JSON (`.github/scripts/listings.json`)
  with the employer's own apply link. Every category is kept.
- **Jobright** has one list per field and level (`JOBRIGHT`).
  It publishes only a Markdown table in each README. Its links go to
  jobright.ai's own page for the job, which is behind a bot check, so the
  employer's link is not known here; `backend/app/scraper/lists.py` finds some on
  the company's own board. Jobright lists old jobs again as new, so a job is
  dated by its id when that is earlier (`_first_added`).

Both are read from raw.githubusercontent.com through `web.get`, behind
robots.txt, once per round. Nothing is copied into the repo. The internship
lists are renamed each season: update `SIMPLIFY` and `JOBRIGHT` when a new
repo starts.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import re
import urllib.error
from dataclasses import dataclass, field
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from . import polite, web
from .details import Pay
from .shortlist import in_english

RAW = "https://raw.githubusercontent.com"

# (url, is an internship list)
SIMPLIFY = (
    (f"{RAW}/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json", True),
    (f"{RAW}/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json", False),
)
_FIELDS = (
    "Software-Engineer", "Data-Analysis", "Product-Management", "Business-Analyst", "Consultant",
    "Account", "Management", "Marketing", "Sales", "Support", "HR", "Legal", "Public-Sector",
    "Education", "Design", "Art",
)
JOBRIGHT = tuple(
    (f"{RAW}/jobright-ai/2026-{name}/master/README.md", student)
    for name, student in (
        *((f"{field}-Internship", True) for field in (*_FIELDS, "Engineer")),
        *((f"{field}-New-Grad", False) for field in (*_FIELDS, "Engineering")),
    )
)
SPEEDYAPPLY = tuple(
    (f"{RAW}/speedyapply/2027-{field}-College-Jobs/main/{name}", student)
    for field in ("SWE", "AI")
    for name, student in (("README.md", True), ("NEW_GRAD_USA.md", False))
)
# Simplify keeps a listing active until someone reports it closed, so very old
# ones are often gone. Older than this is left out.
MAX_AGE_DAYS = 120
WORK_MODEL = {"on site": "onsite", "onsite": "onsite", "hybrid": "hybrid", "remote": "remote"}
# Query keys that only say who sent the click.
_TRACKING = re.compile(r"^(utm_.*|ref|source|src|gh_src|lever-source.*)$", re.IGNORECASE)
_MONTHS = {m: i for i, m in enumerate(
    ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"), 1)}
_JOBRIGHT_ID = re.compile(r"/jobs/info/([0-9a-f]{8})[0-9a-f]{16}$")
_JOBRIGHT_SINCE = dt.datetime(2023, 1, 1, tzinfo=dt.UTC)
_LINK = re.compile(r"\[(?P<text>[^\]]*)\]\((?P<url>[^)\s]+)\)")


_CELL = re.compile(r"(?<!\\)\|")
_HREF = re.compile(r'href="(https?://[^"]+)"')
_TAG = re.compile(r"<[^>]+>")
_AGE = re.compile(r"(\d+)d")
_PAY = re.compile(r"\$([\d,]+(?:\.\d+)?)(k?)/(hr|yr)")
_PERIOD = {"hr": "hour", "yr": "year"}


@dataclass(frozen=True)
class Listed:
    source: str  # "simplify", "speedyapply" or "jobright"
    title: str
    company: str
    apply_url: str
    student: bool
    locations: tuple[str, ...] = ()
    posted_at: str | None = None  # ISO 8601, UTC
    start_term: str | None = None
    work_style: str | None = None  # "onsite", "hybrid", "remote"
    company_domain: str | None = None
    relisted_at: str | None = None
    pay: Pay | None = None


@dataclass
class ListRead:
    """What one round found: the postings, and the sources read whole. A source
    that failed proves nothing, so none of its postings may close."""

    jobs: list[Listed] = field(default_factory=list)
    complete: set[str] = field(default_factory=set)
    failed: dict[str, str] = field(default_factory=dict)


def clean_url(url: str) -> str:
    """The link without click-tracking keys, so the same posting from two
    sources compares equal."""
    parts = urlsplit(url.strip())
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not _TRACKING.match(k)]
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def _domain(url: str) -> str | None:
    host = (urlsplit(url).hostname or "").lower()
    host = host.removeprefix("www.")
    return host if "." in host else None


def parse_simplify(data: object, *, student: bool, now: dt.datetime) -> list[Listed]:
    if not isinstance(data, list):
        raise ValueError("Simplify's listings.json is not a list")
    oldest = (now - dt.timedelta(days=MAX_AGE_DAYS)).timestamp()
    out = []
    for item in data:
        if not isinstance(item, dict):
            continue
        if not item.get("active") or not item.get("is_visible", True):
            continue
        posted = item.get("date_posted")
        if not isinstance(posted, (int, float)) or posted < oldest:
            continue
        url, title, company = item.get("url"), item.get("title"), item.get("company_name")
        if not (isinstance(url, str) and url.startswith("http") and title and company):
            continue
        if not in_english(str(title)):
            continue
        terms = item.get("terms") or []
        out.append(Listed(
            source="simplify",
            title=str(title).strip(),
            company=str(company).strip(),
            apply_url=clean_url(url),
            student=student,
            locations=tuple(str(p).strip() for p in item.get("locations") or () if str(p).strip()),
            posted_at=dt.datetime.fromtimestamp(posted, dt.UTC).isoformat(),
            start_term=str(terms[0]) if student and terms else None,
        ))
    return out


def _posted(text: str, today: dt.date) -> str | None:
    """"Dec 11" has no year: the latest such day on or before today."""
    match = re.fullmatch(r"([A-Za-z]{3})\w*\s+(\d{1,2})", text.strip())
    if not match or match.group(1).lower() not in _MONTHS:
        return None
    month, day = _MONTHS[match.group(1).lower()], int(match.group(2))
    for year in (today.year, today.year - 1):
        try:
            date = dt.date(year, month, day)
        except ValueError:
            continue
        if date <= today:
            return dt.datetime(year, month, day, tzinfo=dt.UTC).isoformat()
    return None


def _first_added(url: str, listed: str | None, today: dt.date) -> str | None:
    """The earlier of the listed day and the time in the job's id: 24 hex digits,
    the first 8 the second it was first added. A time in the future or before
    Jobright's lists is no time, and the listed day stands."""
    match = _JOBRIGHT_ID.search(url)
    if not match:
        return listed
    added = dt.datetime.fromtimestamp(int(match.group(1), 16), dt.UTC)
    latest = dt.datetime.fromisoformat(listed).date() if listed else today
    if added < _JOBRIGHT_SINCE or added.date() >= latest + dt.timedelta(days=not listed):
        return listed
    return added.isoformat()


def parse_jobright(markdown: str, *, student: bool, today: dt.date) -> list[Listed]:
    """The README's table: Company | Job Title | Location | Work Model | Date
    Posted. A row whose company cell is "↳" is the company above's."""
    out = []
    company = domain = None
    for line in markdown.splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 5:
            continue
        title_link = _LINK.search(cells[1])
        if not title_link:
            continue  # the header and its rule
        if cells[0] != "↳":
            found = _LINK.search(cells[0])
            company = (found.group("text") if found else cells[0]).strip("* ").strip()
            domain = _domain(found.group("url")) if found else None
        if not company or not in_english(title_link.group("text")):
            continue
        url = clean_url(title_link.group("url"))
        out.append(Listed(
            source="jobright",
            title=title_link.group("text").strip(),
            company=company,
            apply_url=url,
            student=student,
            locations=(cells[2],) if cells[2] else (),
            posted_at=_first_added(url, _posted(cells[4], today), today),
            work_style=WORK_MODEL.get(cells[3].lower()),
            company_domain=domain,
        ))
    return out


def _plain(cell: str) -> str:
    return html.unescape(_TAG.sub("", cell)).replace("\\|", "|").strip()


def _stated_pay(cell: str) -> Pay | None:
    found = _PAY.fullmatch(cell)
    if not found:
        return None
    amount = float(found[1].replace(",", "")) * (1000 if found[2] else 1)
    return Pay.from_interval("USD", amount, amount, _PERIOD[found[3]])


def parse_speedyapply(markdown: str, *, student: bool, today: dt.date) -> list[Listed]:
    """Each README holds three tables: Company | Position | Location | Salary |
    Posting | Age, the last without Salary. Age is whole days: "4d"."""
    out = []
    for line in markdown.splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in _CELL.split(line.strip())[1:-1]]
        if len(cells) not in (5, 6):
            continue
        link, age = _HREF.search(cells[-2]), _AGE.fullmatch(cells[-1])
        company, title, location = map(_plain, cells[:3])
        if not (link and age and company and title) or not in_english(title):
            continue
        if int(age[1]) > MAX_AGE_DAYS:
            continue
        site = _HREF.search(cells[0])
        posted = today - dt.timedelta(days=int(age[1]))
        out.append(Listed(
            source="speedyapply",
            title=title,
            company=company,
            apply_url=clean_url(html.unescape(link[1])),
            student=student,
            locations=(location,) if location else (),
            posted_at=dt.datetime.combine(posted, dt.time(), dt.UTC).isoformat(),
            company_domain=_domain(site[1]) if site else None,
            pay=_stated_pay(cells[3]) if len(cells) == 6 else None,
        ))
    return out


def read(now: dt.datetime | None = None, robots: polite.Robots | None = None) -> ListRead:
    """Read every list once. Never raises for one list: it lands in `failed`."""
    now = now or dt.datetime.now(dt.UTC)
    robots = robots or polite.Robots()
    result = ListRead()
    sources = [("simplify", url, student) for url, student in SIMPLIFY]
    sources += [("jobright", url, student) for url, student in JOBRIGHT]
    sources += [("speedyapply", url, student) for url, student in SPEEDYAPPLY]
    ok = {"simplify": True, "speedyapply": True, "jobright": True}
    for source, url, student in sources:
        try:
            if not robots.allows(url):
                raise PermissionError("robots.txt disallows it")
            robots.pace(url)
            body = web.get(url, timeout=60)
            if source == "simplify":
                jobs = parse_simplify(json.loads(body), student=student, now=now)
            else:
                parse = parse_speedyapply if source == "speedyapply" else parse_jobright
                jobs = parse(body.decode("utf-8", "replace"), student=student, today=now.date())
            if not jobs:
                raise ValueError("listed no postings")
            result.jobs.extend(jobs)
        except (OSError, ValueError, PermissionError, urllib.error.HTTPError) as error:
            ok[source] = False
            result.failed[url] = str(error) or type(error).__name__
    result.complete = {source for source, whole in ok.items() if whole}
    return result
