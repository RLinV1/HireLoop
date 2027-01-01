"""Job postings for every major straight from public GitHub lists: Simplify's,
SpeedyApply's, coawp's, CareerKernel's and Jobright's.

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
  jobright.ai's own page for the job, which names it only when signed in, so the
  employer's link is not known here; `backend/app/scraper/lists.py` finds some on
  the company's own board. Jobright lists old jobs again as new, so a job is
  dated by its id when that is earlier (`_first_added`).

- **coawp** publishes US internships and co-ops in every field as one JSON file.
- **CareerKernel** publishes one Markdown file per field, named by each README,
  for internships and for full-time jobs. Its full-time list mixes levels, so
  each row carries what its title states (`shortlist.level`) or None. Ages
  count from the file's own "Last rebuilt" time: a list that stops being
  rebuilt must not make old jobs look new. It drops every job after 14 days,
  open or not.

coawp's and CareerKernel's lists are CC BY 4.0: the website credits each with
a link on every job (`frontend/src/lib/job-source.ts`).

All are read from raw.githubusercontent.com through `web.get`, behind
robots.txt, once per round. Nothing is copied into the repo. The internship
lists are renamed each season: update the URLs below when a new repo starts.

- **USAJOBS** (the US government's job site) is read only with the stack's own
  key: its terms forbid sharing one, so the live site never holds one (the
  backend passes `usajobs` only off the live site, `backend/app/scraper/lists.py`).
  Its search API (`USAJOBS`) answers with each federal job's own page as the
  link. Only the Pathways hiring paths are read: students (internships) and
  recent graduates. The API wants the key holder's email as the User-Agent.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from . import polite, web
from .details import Pay
from .shortlist import in_english, level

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
VERSIONS = "https://api.github.com/repos/jobright-ai/{repo}/commits?path=README.md&per_page=100&page={page}&since={since}"
VERSION_PAGES = 3
FIRST_FILL_STEP = 3
SPEEDYAPPLY = tuple(
    (f"{RAW}/speedyapply/2027-{field}-College-Jobs/main/{name}", student)
    for field in ("SWE", "AI")
    for name, student in (("README.md", True), ("NEW_GRAD_USA.md", False))
)
COAWP = f"{RAW}/coawp-com/US-Internships-2027/HEAD/listings.json"
CAREERKERNEL = (
    (f"{RAW}/Careerkernel-io/Summer-2027-Internships/HEAD/", True),
    (f"{RAW}/Careerkernel-io/2027-New-Grad-Jobs/HEAD/", False),
)
USAJOBS = "https://data.usajobs.gov/api/Search"
# (HiringPath, is an internship): Pathways students and recent graduates.
USAJOBS_PATHS = (("student", True), ("graduates", False))
USAJOBS_PAGE = 500  # the API's most per page
USAJOBS_MAX_PAGES = 20
# RateIntervalCode, as `details.Pay.from_interval` spells the period.
_USAJOBS_PERIOD = {"PA": "year", "PH": "hour", "PM": "month", "PW": "week", "BW": "2 WEEK"}
_USAJOBS_HOST = re.compile(r"(?:[a-z0-9-]+\.)*usajobs\.gov", re.IGNORECASE)
_HEADER_UNSAFE = re.compile(r"[\x00-\x20\x7f]")
_EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
MAX_PLACES = 50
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
_LINK = re.compile(r"\[(?P<text>.*?)\]\((?P<url>[^)\s]+)\s*\)")


_CELL = re.compile(r"(?<!\\)\|")
_HREF = re.compile(r'href="(https?://[^"]+)"')
_TAG = re.compile(r"<[^>]+>")
_AGE = re.compile(r"(\d+)d")
_PAY = re.compile(r"\$([\d,]+(?:\.\d+)?)(k?)/(hr|yr)")
_PERIOD = {"hr": "hour", "yr": "year"}
_CK_FILE = re.compile(r"\blistings/[\w-]+\.md\b")
_CK_REBUILT = re.compile(
    r"Last rebuilt (\d{1,2}) ([A-Z][a-z]{2})\w* (\d{4}), (\d{1,2}):(\d{2}) UTC")
_CK_AGE = re.compile(r"(\d+)([hd])")
_CK_LINK = re.compile(r"\]\((https?://[^)\s]+)\)$")
_CK_COUNTS = re.compile(r"\s*\+\d+ more$|(?:^|, )\d+ Locations(?=,|$)")
_WORKDAY_PLACE = re.compile(r"\.myworkdayjobs\.com/(?:[^/?]+/)*?job/([^/?]+)/[^/?]+")


@dataclass(frozen=True)
class Listed:
    source: str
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
    level: str | None = "new_grad"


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


def parse_coawp(data: object, *, now: dt.datetime) -> list[Listed]:
    if not isinstance(data, list):
        raise ValueError("coawp's listings.json is not a list")
    oldest = now - dt.timedelta(days=MAX_AGE_DAYS)
    out = []
    for item in data:
        if not isinstance(item, dict):
            continue
        url, title, company = item.get("apply_url"), item.get("title"), item.get("company")
        if not (isinstance(url, str) and url.startswith("http") and title and company):
            continue
        try:
            day = dt.date.fromisoformat(str(item.get("posted")))
        except ValueError:
            continue
        posted = dt.datetime.combine(day, dt.time(), dt.UTC)
        if posted < oldest or not in_english(str(title)):
            continue
        terms = item.get("terms") or []
        out.append(Listed(
            source="coawp",
            title=str(title).strip(),
            company=str(company).strip(),
            apply_url=clean_url(url),
            student=True,
            locations=tuple(str(p).strip() for p in item.get("locations") or () if str(p).strip()),
            posted_at=posted.isoformat(),
            start_term=str(terms[0]) if terms else None,
            work_style=WORK_MODEL.get(str(item.get("work_mode"))),
        ))
    return out


def _careerkernel_place(cell: str, url: str) -> str | None:
    place = _CK_COUNTS.sub("", _plain(cell)).strip(" ,\u2014")
    if not place and (found := _WORKDAY_PLACE.search(url)):
        place = found[1].replace("-", " ")
    return " ".join(place.split()) or None


def parse_careerkernel(markdown: str, *, student: bool, now: dt.datetime) -> list[Listed]:
    """Company | Role | Location | Posted | H-1B history | Apply, where Posted is
    the age at the rebuild the file names: "30h" or "2d"."""
    stamp = _CK_REBUILT.search(markdown)
    if not stamp:
        raise ValueError("CareerKernel's file names no rebuild time")
    day, month, year, hour, minute = stamp.groups()
    rebuilt = min(now, dt.datetime(
        int(year), _MONTHS[month.lower()], int(day), int(hour), int(minute), tzinfo=dt.UTC))
    out = []
    for line in markdown.splitlines():
        if not line.startswith("| **"):
            continue
        cells = [c.strip() for c in _CELL.split(line.strip())[1:-1]]
        if len(cells) != 6:
            continue
        link, age = _CK_LINK.search(cells[5]), _CK_AGE.fullmatch(cells[3])
        company, title = _plain(cells[0].strip("*")), _plain(cells[1])
        if not (link and age and company and title) or not in_english(title):
            continue
        url = clean_url(html.unescape(link[1]))
        place, stated = _careerkernel_place(cells[2], url), level(title)
        old = dt.timedelta(hours=int(age[1])) if age[2] == "h" else dt.timedelta(days=int(age[1]))
        out.append(Listed(
            source="careerkernel",
            title=title,
            company=company,
            apply_url=url,
            student=student or stated == "student",
            locations=(place,) if place else (),
            posted_at=(rebuilt - old).isoformat(),
            level=stated,
        ))
    return out


def usajobs_headers(key: str, email: str) -> dict[str, str]:
    """The headers USAJOBS asks for: its key, and the email it was issued to as
    the User-Agent. A value that could break a header is refused, not sent."""
    key, email = key.strip(), email.strip()
    if not key or _HEADER_UNSAFE.search(key) or len(key) > 200:
        raise ValueError("USAJOBS_API_KEY is not a key")
    if not _EMAIL.fullmatch(email) or _HEADER_UNSAFE.search(email) or len(email) > 254:
        raise ValueError("USAJOBS_EMAIL is not an email address")
    return {"Authorization-Key": key, "User-Agent": email}


def _usajobs_amount(value: object) -> float | None:
    try:
        amount = float(str(value).replace(",", "").replace("$", "").strip())
    except ValueError:
        return None
    return amount if amount > 0 else None


def _usajobs_link(value: object) -> str | None:
    """The job's own page on usajobs.gov, without the `:443` the API writes."""
    if not isinstance(value, str):
        return None
    try:
        parts = urlsplit(value.strip())
        port = parts.port
    except ValueError:
        return None
    host = parts.hostname
    if parts.scheme != "https" or not host or not _USAJOBS_HOST.fullmatch(host):
        return None
    if port not in (None, 443) or parts.username or parts.password:
        return None
    return urlunsplit(("https", host.lower(), parts.path, parts.query, ""))


def _items(value: object) -> list:
    return value if isinstance(value, list) else []


def parse_usajobs(data: object, *, student: bool, now: dt.datetime) -> tuple[list[Listed], int]:
    """One page of USAJOBS' search: its postings and how many pages there are."""
    result = data.get("SearchResult") if isinstance(data, dict) else None
    if not isinstance(result, dict) or not isinstance(result.get("SearchResultItems"), list):
        raise ValueError("USAJOBS answered no SearchResult")
    try:
        pages = int((result.get("UserArea") or {}).get("NumberOfPages") or 0)
    except (TypeError, ValueError, AttributeError):
        pages = 0
    oldest = now - dt.timedelta(days=MAX_AGE_DAYS)
    out = []
    for item in result["SearchResultItems"]:
        job = item.get("MatchedObjectDescriptor") if isinstance(item, dict) else None
        if not isinstance(job, dict):
            continue
        title = " ".join(str(job.get("PositionTitle") or "").split())
        agency = job.get("OrganizationName") or job.get("DepartmentName") or ""
        company = " ".join(str(agency).split())
        url = _usajobs_link(job.get("PositionURI"))
        if not (title and company and url) or not in_english(title):
            continue
        try:
            day = dt.date.fromisoformat(str(job.get("PublicationStartDate") or "")[:10])
        except ValueError:
            continue
        posted = dt.datetime.combine(day, dt.time(), dt.UTC)
        if posted < oldest:
            continue
        places, remote = [], False
        for spot in _items(job.get("PositionLocation")):
            if not isinstance(spot, dict):
                continue
            name = " ".join(str(spot.get("LocationName") or spot.get("CityName") or "").split())
            if "remote job" in name.lower():
                remote = True
            elif name and name not in places:
                places.append(name)
        pay = None
        for stated in _items(job.get("PositionRemuneration")):
            if isinstance(stated, dict):
                pay = Pay.from_interval(
                    "USD", _usajobs_amount(stated.get("MinimumRange")),
                    _usajobs_amount(stated.get("MaximumRange")),
                    _USAJOBS_PERIOD.get(str(stated.get("RateIntervalCode") or "").upper()),
                )
                break
        out.append(Listed(
            source="usajobs",
            title=title,
            company=company,
            apply_url=url,
            student=student,
            locations=tuple(places[:MAX_PLACES]),
            posted_at=posted.isoformat(),
            work_style="remote" if remote and not places else None,
            pay=pay,
        ))
    return out, pages


def _read_usajobs(
    headers: dict[str, str], fetch, *, student: bool, path: str, now: dt.datetime
) -> list[Listed]:
    """Every page of one hiring path. A short or broken page fails the path."""
    jobs: list[Listed] = []
    page, pages = 1, 1
    while page <= pages:
        if page > USAJOBS_MAX_PAGES:
            raise ValueError(f"more than {USAJOBS_MAX_PAGES} pages")
        query = urlencode({"HiringPath": path, "ResultsPerPage": USAJOBS_PAGE, "Page": page})
        found, pages = parse_usajobs(
            json.loads(fetch(f"{USAJOBS}?{query}", headers)), student=student, now=now)
        jobs += found
        page += 1
    return jobs


def read(
    now: dt.datetime | None = None,
    robots: polite.Robots | None = None,
    since: dt.datetime | None = None,
    usajobs: tuple[str, str] | None = None,
) -> ListRead:
    """Read every list once. Never raises for one list: it lands in `failed`.
    `since` also reads the versions of Jobright's internship lists from then on:
    each names only its newest 100 jobs, and some fields add more in a few hours.
    `usajobs` is the stack's own (key, email); without it USAJOBS is not read."""
    now = now or dt.datetime.now(dt.UTC)
    robots = robots or polite.Robots()
    result = ListRead()
    sources = [("simplify", url, student) for url, student in SIMPLIFY]
    sources += [("jobright", url, student) for url, student in JOBRIGHT]
    sources += [("speedyapply", url, student) for url, student in SPEEDYAPPLY]
    sources += [("coawp", COAWP, True)]
    sources += [("careerkernel", url, student) for url, student in CAREERKERNEL]
    ok = {source: True for source, _, _ in sources}

    def fetch(url: str) -> bytes:
        if not robots.allows(url):
            raise PermissionError("robots.txt disallows it")
        robots.pace(url)
        return web.get(url, timeout=60)

    def fetch_usajobs(url: str, headers: dict[str, str]) -> bytes:
        if not robots.allows(url):
            raise PermissionError("robots.txt disallows it")
        robots.pace(url)
        agent = headers["User-Agent"]
        return web.get(url, timeout=60, headers=headers, user_agent=agent)

    def parsed(source: str, url: str, student: bool) -> list[Listed]:
        body = fetch(url)
        if source == "simplify":
            return parse_simplify(json.loads(body), student=student, now=now)
        if source == "coawp":
            return parse_coawp(json.loads(body), now=now)
        text = body.decode("utf-8", "replace")
        if source == "careerkernel":
            return parse_careerkernel(text, student=student, now=now)
        parse = parse_speedyapply if source == "speedyapply" else parse_jobright
        return parse(text, student=student, today=now.date())

    def past(address: str) -> list[Listed]:
        repo, shas = address.split("/")[4], []
        for page in range(1, VERSION_PAGES + 1):
            found = json.loads(fetch(VERSIONS.format(
                repo=repo, page=page, since=since.strftime("%Y-%m-%dT%H:%M:%SZ"))))
            shas += [version["sha"] for version in found]
            if len(found) < 100:
                break
        if now - since > dt.timedelta(days=2):
            shas = shas[::FIRST_FILL_STEP]

        def version(sha: str) -> list[Listed] | None:
            try:
                return parsed("jobright", address.replace("/master/", f"/{sha}/"), True)
            except (OSError, ValueError):
                return None

        with ThreadPoolExecutor(8) as pool:
            versions = list(pool.map(version, shas))
        if missed := versions.count(None):
            result.failed[f"{address} (past versions)"] = f"{missed} of {len(shas)} not read"
        return [job for jobs in versions for job in jobs or ()]

    def failed(source: str, url: str, error: Exception) -> None:
        ok[source] = False
        result.failed[url] = str(error) or type(error).__name__

    for source, address, student in sources:
        urls = [address]
        if source == "careerkernel":
            try:
                readme = fetch(address + "README.md").decode("utf-8", "replace")
                urls = [address + name for name in dict.fromkeys(_CK_FILE.findall(readme))]
                if not urls:
                    raise ValueError("named no listings")
            except (OSError, ValueError) as error:
                failed(source, address + "README.md", error)
                continue
        for url in urls:
            try:
                jobs = parsed(source, url, student)
                if not jobs:
                    raise ValueError("listed no postings")
                result.jobs.extend(jobs)
            except (OSError, ValueError) as error:
                failed(source, url, error)
    if since:
        named = {job.apply_url for job in result.jobs}
        for address, student in JOBRIGHT:
            if not student:
                continue
            try:
                for job in past(address):
                    if job.apply_url not in named:
                        named.add(job.apply_url)
                        result.jobs.append(job)
            except (OSError, ValueError, KeyError, TypeError) as error:
                result.failed[f"{address} (past versions)"] = str(error) or type(error).__name__
    if usajobs is not None:
        ok["usajobs"] = True
        try:
            headers = usajobs_headers(*usajobs)
        except ValueError as error:
            failed("usajobs", USAJOBS, error)
        else:
            for path, student in USAJOBS_PATHS:
                try:
                    jobs = _read_usajobs(
                        headers, fetch_usajobs, student=student, path=path, now=now)
                    if not jobs:
                        raise ValueError("listed no postings")
                    result.jobs.extend(jobs)
                except (OSError, ValueError) as error:
                    failed("usajobs", f"{USAJOBS}?HiringPath={path}", error)
    result.complete = {source for source, whole in ok.items() if whole}
    return result
