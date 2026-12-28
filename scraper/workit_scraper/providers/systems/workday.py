"""Reading workday company job boards: its reader, its page reader and its record."""

from __future__ import annotations

import json
import re
import urllib.error
import urllib.parse
from collections import Counter
from collections.abc import Callable
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

from workit_scraper import details, shortlist, web
from workit_scraper.providers import fetch
from workit_scraper.providers.fetch import _iso
from workit_scraper.providers.model import (
    BoardNotFound,
    Incomplete,
    Job,
    Provider,
    Refused,
    TooLarge,
)
from workit_scraper.providers.registry import _parts, job_url, listing_url
from workit_scraper.providers.text import (
    _described,
    _ld_posting,
    _page,
    _place,
    _places,
    _work_style,
)

#: Postings per request: Workday answers a larger `limit` with a 400.
WORKDAY_PAGE = 20


#: The most a Workday list will report. A board answering exactly this is capped:
#: NVIDIA reports 2,000 and has 2,676, and an offset past 2,000 returns its first
#: page again. A board that reports more (Northrop Grumman: 3,740) pages past it.
WORKDAY_CAP = 2000


#: The largest Workday board read: 250 requests, about 2 minutes of one worker.
#: The ~20 boards past it on 2026-10-10 are retail and hospital chains (Dollar
#: Tree 25,026, CVS 18,575, Lowe's 12,701) plus Accenture (42,179) and Walmart.
WORKDAY_MAX = 5000


#: How many nested dimensions a capped board may split by before giving up.
MAX_FACET_DEPTH = 3
MAX_SITEMAP_DETAILS = 24


def public_postings(
    token: str,
    company: str,
    site_maps: list[str],
    *,
    allows: Callable[[str], bool],
    pace: Callable[[str], None],
) -> list[Job] | None:
    """Verify recent early-career postings from a board's advertised sitemap.

    Workday can cap the sitemap at 100 undated links. It only proves the
    existence of jobs whose own pages confirmed their dates. None means the
    employer did not advertise a sitemap for this site.
    """
    origin, site = token.split("/", 1)
    host = f"{origin}.myworkdayjobs.com"
    sitemap = next((
        url for url in site_maps
        if _site_path(url, host) == f"/{site}/sitemap.xml".lower()
    ), None)
    if sitemap is None:
        return None
    if not allows(sitemap):
        raise PermissionError("robots.txt disallows the advertised Workday sitemap")

    pattern = re.compile(
        rf"/(?:[a-z]{{2}}(?:-[a-z]{{2}})?/)?{re.escape(site)}(/job/.+)", re.I
    )

    def allow_redirect(url: str) -> bool:
        path = _site_path(url, host) or ""
        if not (pattern.fullmatch(path) or path == _site_path(sitemap, host)) or not allows(url):
            return False
        pace(url)
        return True

    opener = web.public_page_opener(allow_redirect)
    pace(sitemap)
    try:
        root = ElementTree.fromstring(fetch._get_text(sitemap, opener=opener))
    except (BoardNotFound, ElementTree.ParseError) as error:
        raise Incomplete("unreadable advertised Workday sitemap") from error
    if root.tag.rsplit("}", 1)[-1] != "urlset":
        raise Incomplete("Workday sitemap is not a list of URLs")

    candidates: dict[str, tuple[str, str]] = {}
    for loc in root.findall("{*}url/{*}loc"):
        link = (loc.text or "").strip()
        path = _site_path(link, host)
        match = pattern.fullmatch(path) if path else None
        if match is None:
            continue
        # Keep exactly the same posting ID the CXS reader uses.
        external_id = urlsplit(link).path[match.start(1):].rstrip("/")
        slug = unquote(external_id.rsplit("/", 1)[-1]).rsplit("_", 1)[0]
        title = re.sub(r"\bco[- ]op\b", "coop", slug, flags=re.I).replace("-", " ")
        if shortlist.classify(title):
            candidates.setdefault(external_id, (link, title))

    sample = list(candidates.items())
    if len(sample) > MAX_SITEMAP_DETAILS:
        leading = MAX_SITEMAP_DETAILS // 2
        other = sample[leading:]
        blocks = (len(other) + leading - 1) // leading
        start = (datetime.now(UTC).date().toordinal() % blocks) * leading
        sample = [*sample[:leading], *other[start:start + leading]]

    jobs: list[Job] = []
    for external_id, (link, title) in sample:
        if not allows(link):
            continue
        try:
            pace(link)
            html = fetch._get_text(link, opener=opener)
            if "cloudflare_error" in html:
                raise Refused("Workday returned a security challenge")
            posting = _ld_posting(html)
            if posting:
                job = _public_posting(token, company, external_id, link, posting)
            else:
                if "window.workday" not in html:
                    continue
                detail = job_url("workday", token, external_id)
                if not allows(detail):
                    continue
                pace(detail)
                fallback = Job(
                    "workday", token, company, external_id, title,
                    _canonical_link(token, external_id, link),
                )
                job = describe_workday(fallback)
                if not (job.posted_at and shortlist.recent(job)
                        and shortlist.classify_with_description(job.title, job.description)):
                    continue
        except (Refused, Incomplete):
            if jobs:
                break
            raise
        except urllib.error.HTTPError as error:
            if error.code in {401, 403, 429}:
                if jobs:
                    break
                raise
            continue
        except (BoardNotFound, OSError):
            continue
        if job is not None:
            jobs.append(job)
    return jobs


def _site_path(url: str, host: str) -> str | None:
    parts = urlsplit(url)
    if parts.scheme == "https" and parts.netloc.lower() == host and not parts.query:
        return parts.path.lower()
    return None


def _canonical_link(token: str, external_id: str, url: str) -> str:
    return f"https://{urlsplit(url).netloc}/{token.split('/', 1)[1]}{external_id}"


def _public_posting(
    token: str, company: str, external_id: str, url: str, posting: dict
) -> Job | None:
    title = str(posting.get("title") or "").strip()
    posted_at = _iso(posting.get("datePosted"))
    if not posted_at or not title:
        return None
    valid_through = posting.get("validThrough")
    if expiry := _iso(valid_through):
        closes = datetime.fromisoformat(expiry)
        if isinstance(valid_through, str) and len(valid_through) == 10:
            closes += timedelta(days=1)
        if closes < datetime.now(UTC):
            return None
    # Use the sitemap's link for the GET, and the CXS path for storage
    # so a different source for the same employer posting keeps the same entry.
    canonical = _canonical_link(token, external_id, url)
    description = posting.get("description")
    full, roles = _described(description if isinstance(description, str) else None)
    if not shortlist.classify_with_description(title, full):
        return None
    locations = posting.get("jobLocation") or []
    if isinstance(locations, dict):
        locations = [locations]
    if not isinstance(locations, list):
        locations = []
    addresses = (loc.get("address") for loc in locations if isinstance(loc, dict))
    places = _places(
        _place(address.get("addressLocality"), address.get("addressRegion"),
               address.get("addressCountry"))
        for address in addresses if isinstance(address, dict)
    )
    identifier = posting.get("identifier")
    requisition = identifier.get("value") if isinstance(identifier, dict) else None
    job = Job(
        "workday", token, company, external_id, title, canonical, posted_at=posted_at,
        page=_page(
            title, full, roles=roles,
            stated_type=details.job_type_label(posting.get("employmentType")),
            stated_style="Remote" if posting.get("jobLocationType") == "TELECOMMUTE" else None,
            offices=(places,) if places else (),
            requisition=str(requisition).strip() if requisition else None,
        ),
    )
    return job if shortlist.recent(job) else None


def workday(
    token: str, company: str, *, pace: Callable[[str], None] = lambda url: None
) -> list[Job]:
    """Every posting on a Workday board inside the Jobs page's window, or every
    posting it holds, or nothing.

    The list comes 20 postings a request, and `pace` is called before each one but
    the first, which the caller paces like any board's one request. The list names
    newest postings first, so the read stops after two pages in a row whose every
    row is older than the window (`_past_window`): one page can be pinned older
    rows. A read that reaches the end of the list and does not
    add up to the count Workday gave raises `Incomplete`.

    A board reporting exactly WORKDAY_CAP, or past WORKDAY_MAX, is read through
    the window the same way. When the window is not reached first, the capped one
    is split recursively by its facets, up to MAX_FACET_DEPTH dimensions deep, or
    raises `TooLarge` when it cannot be split, and so does one past WORKDAY_MAX.
    """
    url = listing_url("workday", token)
    try:
        first = _workday_page(url, {}, 0)
    except urllib.error.HTTPError as error:
        # A tenant that does not exist, or the right tenant on the wrong data
        # centre, is a 422 rather than a 404.
        if error.code == 422:
            raise BoardNotFound(url) from error
        raise
    size = _listed_total(first)
    is_capped = size == WORKDAY_CAP
    limit = WORKDAY_CAP if is_capped else min(size, WORKDAY_MAX)
    rows: dict[str, dict] = {}
    if not _page_slice(url, pace, {}, first, rows, limit=limit, window=True):
        if is_capped:
            size = _real_size(first)
            if size is None:
                raise TooLarge(
                    f"capped at {WORKDAY_CAP:,} postings, and no two facets agree on a size"
                )
        if size > WORKDAY_MAX:
            raise TooLarge(f"{size:,} postings")
        if is_capped:
            # Some postings do not have a value for the facet used to split
            # the board. Keep the unfiltered rows and reconcile their union.
            _split_capped(url, pace, first, {}, set(), 0, rows)
        if len(rows) != size:
            raise Incomplete(f"read {len(rows):,} distinct postings of {size:,}")

    host = "https://{tenant}.{wd}.myworkdayjobs.com/{site}".format(**_parts("workday", token))
    today = datetime.now(UTC).date()
    return [
        Job(
            ats="workday",
            token=token,
            company=company,
            # The posting's path, which its own record is read by.
            external_id=row["externalPath"],
            title=(row.get("title") or "").strip(),
            apply_url=f"{host}{row['externalPath']}",
            location=_workday_location(row.get("locationsText")),
            # Only a relative date ("Posted 3 Days Ago"); the posting's own
            # record has the exact one (`describe_workday`).
            posted_at=_workday_posted(row.get("postedOn"), today),
        )
        for row in rows.values()
        if row.get("externalPath")
    ]


def _workday_page(url: str, facets: dict, offset: int) -> dict:
    payload = fetch._post_json(
        url, {"appliedFacets": facets, "limit": WORKDAY_PAGE, "offset": offset, "searchText": ""}
    )
    assert isinstance(payload, dict)
    return payload


def _listed_total(page: dict) -> int:
    total = page.get("total")
    if type(total) is not int or total < 0:
        raise Incomplete("missing or invalid Workday posting count")
    if total == 0 and page.get("jobPostings"):
        raise Incomplete("Workday reported no postings but returned jobs")
    return total


def _flat_facets(page: dict) -> dict[str, list[dict]]:
    """Flat facets from a page: {parameter: values} for dimensions whose values all
    have an id and an integer count (skipping wrapper facets with no id)."""
    return {
        facet.get("facetParameter"): values
        for facet in page.get("facets") or []
        if facet.get("facetParameter")
        and (values := facet.get("values"))
        and all(isinstance(v.get("count"), int) and v.get("id") for v in values)
    }


def _real_size(first: dict) -> int | None:
    """A capped board's real size: the sum two or more facets agree on, or None."""
    filters = _flat_facets(first)
    sums = Counter(sum(v["count"] for v in values) for values in filters.values())
    agreed = [total for total, n in sums.items() if n >= 2 and total >= WORKDAY_CAP]
    return max(agreed) if agreed else None


def _pick_dimension(facets: dict[str, list[dict]], used: set[str]) -> tuple[str, list[dict]] | None:
    """The best unused dimension to split by: the one whose largest value is smallest,
    skipping dimensions already used and those whose sum is below the cap (a facet
    summing to 5 once gave 548 of 4,390 postings)."""
    best: tuple[str, int, list[dict]] | None = None
    for name, values in facets.items():
        if name in used:
            continue
        if sum(v["count"] for v in values) < WORKDAY_CAP:
            continue
        largest = max(v["count"] for v in values)
        if best is None or largest < best[1]:
            best = (name, largest, values)
    return (best[0], best[2]) if best is not None else None


def _page_slice(
    url: str,
    pace: Callable[[str], None],
    facets: dict,
    first_page: dict,
    rows: dict[str, dict],
    *,
    limit: int | None = None,
    window: bool = False,
) -> bool:
    """Page one (possibly filtered) query to exhaustion, or to `limit` rows,
    collecting rows. With `window`, stop after two pages in a row wholly older
    than the window, and say so."""
    offset, expected, old_pages = 0, None, 0
    while expected is None or offset < (expected if limit is None else min(expected, limit)):
        if offset:
            pace(url)
            try:
                page = _workday_page(url, facets, offset)
            except BoardNotFound as error:
                raise Incomplete(f"no page at offset {offset:,}") from error
        else:
            page = first_page
        # Only the first page of a search carries the count; later pages say 0.
        expected = _listed_total(page) if expected is None else expected
        postings = page.get("jobPostings") or []
        for row in postings:
            # AT&T's list has a row with only a requisition number: counted
            # in the total and linked nowhere, so counted here and never a Job.
            rows.setdefault(row.get("externalPath") or json.dumps(row, sort_keys=True), row)
        if not postings:
            break
        old = all(_past_window(row.get("postedOn")) for row in postings)
        old_pages = old_pages + 1 if old else 0
        if window and old_pages == 2:
            return True
        offset += WORKDAY_PAGE
    return False


def _past_window(text: str | None) -> bool:
    match = re.fullmatch(r"Posted (\d+)\+? Days? Ago", (text or "").strip())
    return bool(match) and int(match[1]) > shortlist.RECENT_DAYS + 1


def _split_capped(
    url: str,
    pace: Callable[[str], None],
    page: dict,
    applied: dict,
    used: set[str],
    depth: int,
    rows: dict[str, dict],
) -> None:
    """Split a capped query by the best unused dimension, recursing if a slice is
    still capped.  Collects rows into *rows* (deduped by externalPath via
    setdefault).  Raises TooLarge when no dimension is left or depth reaches
    MAX_FACET_DEPTH."""
    facets = _flat_facets(page)
    pick = _pick_dimension(facets, used)
    if pick is None or depth >= MAX_FACET_DEPTH:
        raise TooLarge(f"capped at {WORKDAY_CAP:,}, no usable dimension at depth {depth}")
    dim, values = pick
    for v in values:
        if v["count"] == 0:
            continue
        pace(url)
        query = {**applied, dim: [v["id"]]}
        try:
            sub = _workday_page(url, query, 0)
        except BoardNotFound as error:
            raise Incomplete(f"no page for slice {query}") from error
        total = _listed_total(sub)
        if total == 0:
            continue
        if total != WORKDAY_CAP:
            _page_slice(url, pace, query, sub, rows)
        else:
            _split_capped(url, pace, sub, query, used | {dim}, depth + 1, rows)


def _workday_location(text: str | None) -> str | None:
    """The list's place, or None for "3 Locations": the posting's own record names
    them (`describe_workday`)."""
    text = (text or "").strip()
    return None if not text or re.fullmatch(r"\d+ Locations", text) else text


def _workday_posted(text: str | None, today: date) -> str | None:
    """A date from "Posted Today", "Posted Yesterday" or "Posted 3 Days Ago",
    counted back from today in UTC (so a day either side of the employer's own).
    "Posted 30+ Days Ago" is dated 30 days back: at least that old, so outside
    the window."""
    match = re.fullmatch(r"Posted (?:(Today)|(Yesterday)|(\d+)\+? Days? Ago)", (text or "").strip())
    if not match:
        return None
    days = 0 if match[1] else 1 if match[2] else int(match[3])
    return _iso((today - timedelta(days=days)).isoformat())


def _workday_work_style(value: object) -> str | None:
    """Workday's `remoteType` is the employer's own wording, ~80 kinds of it across
    the first sweep: "Hybrid", "On-Site", "Partially Remote", "Office Worker (NOT
    Remote)", "Remote work is not available". A refusal of remote work is on site;
    any mention of hybrid (or "Flex") is hybrid, so "Hybrid or 100% Remote" is too;
    then remote; then the on-site words. Others ("Field", "As Needed") say nothing.
    """
    text = re.sub(r"^(?:remote type\s*-\s*|#li-)", "", str(value or "").strip().lower())
    if re.search(r"not remote|remote work is not|not eligible|non[- ]flex", text):
        return "On site"
    if re.search(r"hybrid|partially remote|\bflex\b|office or home", text):
        return "Hybrid"
    if re.search(r"remote|work from home", text):
        return "Remote"
    if re.search(r"on[- ]?site|in[- ]?office|in[- ]?person|on campus|^office\b", text):
        return "On site"
    return None


def describe_workday(job: Job) -> Job:
    """The same Workday posting with what only its own record says: the
    description, its places, the date it went up, the time type, work model and
    requisition number.

    `startDate` is the day the posting went up, not when the job starts: it is
    exactly the list's "Posted 3 Days Ago" on every posting compared (2026-10-10).

    `jobReqId` is the requisition, the job itself: posted on two careers sites, it
    is one requisition with two paths (Autodesk's "..._26WD100002-1" on `ext` and
    "..._26WD100002-3" on `uni`). Only the record states it whole. The path ends in
    a slug of it plus a posting number, which no rule can split from an id that
    ends in digits itself (Amgen's "R-257526"), and the list's `bulletFields`
    show whatever each employer chose to show there.
    """
    payload = fetch._get_json(job_url("workday", job.token, job.external_id))
    assert isinstance(payload, dict)
    info = payload.get("jobPostingInfo") or {}
    title = str(info.get("title") or job.title).strip()
    # All its places as one location, as Workable's are: the card would say only
    # "3 locations" of three offices, and the backend's resolver splits on ";".
    places = _places(
        str(place).strip()
        for place in [info.get("location"), *(info.get("additionalLocations") or [])]
        if place
    )
    full, roles = _described(info.get("jobDescription"))
    return replace(
        job,
        title=title,
        posted_at=_iso(info.get("startDate")) or job.posted_at,
        page=_page(
            title,
            full,
            roles=roles,
            stated_type=details.job_type_label(info.get("timeType")),
            stated_style=_workday_work_style(info.get("remoteType"))
            or _work_style(None, job.location),
            offices=(places,) if places else (),
            requisition=str(info.get("jobReqId") or "").strip() or None,
        ),
    )


PROVIDER = Provider(
    # What a Workday careers page itself calls: a POST of a search, answered 20
    # postings at a time. Not a documented public API (an accepted risk, like
    # Workable's per-posting page). `token` is "{tenant}.{wd}/{site}".
    listing_url="https://{tenant}.{wd}.myworkdayjobs.com/wday/cxs/{tenant}/{site}/jobs",
    read=workday,
    # {tenant}.wd{N}.myworkdayjobs.com/{locale}/{site}/job/..., whose token is
    # "{tenant}.wd{N}/{site}": all three are needed to reach the board. The
    # locale ("en-US") is optional, and a site can be two letters itself
    # (Boeing's "DA"), so a locale is only skipped when a site follows it.
    # build_boards.WORKDAY_SITE reads Workday's other address.
    apply_link=re.compile(
        r"//([a-z0-9-]+\.wd\d+)\.myworkdayjobs\.com/(?:[a-z]{2}(?:-[a-z]{2})?/)?"
        r"(?!(?:job|details|wday)/)([a-z0-9_-]+)",
        re.I,
    ),
    # Workday's list has the title, the place and a relative date; the
    # description, the exact date and the job type are on the posting's own
    # record. `job_id` is the posting's path ("/job/China-Shanghai/..._JR2024692").
    job_url="https://{tenant}.{wd}.myworkdayjobs.com/wday/cxs/{tenant}/{site}{job_id}",
    describe=describe_workday,
    paged=True,
    page_date=True,
    # A Workday tenant's robots.txt names its careers sites, not the API path
    # under them: Caterpillar's disallows `/CaterpillarCareers/`, and reading that
    # site's postings through the API would be reading what the employer asked
    # crawlers to leave alone.
    careers_site="https://{tenant}.{wd}.myworkdayjobs.com/{site}/",
    # One pace across all its data centres (`nvidia.wd5.myworkdayjobs.com`), the
    # cautious reading: ten requests a second to Workday as a whole.
    subdomains="myworkdayjobs.com",
    # It serves `/NVIDIAExternalCareerSite/` and `/nvidiaexternalcareersite/`
    # alike, and build_boards.py lower-cases every slug, so a rule written
    # `Disallow: /CaterpillarCareers/` must still stop `/caterpillarcareers/`.
    case_blind=True,
    # It pages 20 postings a request over ~1,650 boards. So each run reads boards,
    # least recently read first, until this runs out; the rest wait for a later
    # run, which proves nothing about them either way. A board started in time is
    # finished. 12 minutes keeps a run near 15 of its 30.
    budget_s=12 * 60,
    delay_s=0.5,
    refusal_waits=(1.0, 2.0, 4.0, 4.0, 4.0),
    refusal_limit=25,
    # The careers site's settings, as JSON: what its header draws from. Its logo
    # (`/{site}/assets/logo`) is the site's banner, not a square -- NVIDIA's is
    # 1200x627 -- so only the website it names is read (no `logo_pattern`).
    logo_page="https://{tenant}.{wd}.myworkdayjobs.com/wday/cxs/{tenant}/{site}/approot",
)
