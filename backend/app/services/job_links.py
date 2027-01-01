import re
from urllib.parse import parse_qsl, urlsplit

_UUID = r"([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})"

_SHARED = tuple((hosts, re.compile(path, re.IGNORECASE)) for hosts, path in (
    (("lever.co",), rf"^/[^/]+/{_UUID}"),
    (("ashbyhq.com",), rf"^/[^/]+/{_UUID}"),
    (("rippling.com",), rf"/jobs/{_UUID}"),
    (("pinpointhq.com",), rf"/postings/{_UUID}"),
    (("workable.com",), r"/j/(\w+)(?:/|$)"),
    (("smartrecruiters.com",), r"^/[^/]+/(\d{9,})(?:[-/]|$)"),
    (("jobvite.com",), r"^/(?:careers/)?[^/]+/job/(\w+)(?:/|$)"),
    (("paylocity.com",), r"/jobs/(?:details|apply)/(\d+)(?:/|$)"),
    (("amazon.jobs",), r"/jobs/(\d+)(?:/|$)"),
))

_PER_HOST = tuple((hosts, re.compile(path, re.IGNORECASE)) for hosts, path in (
    (("oraclecloud.com",), r"/sites/[^/]+/(?:requisitions/)?(?:job|preview)/(\w+)(?:/|$)"),
    (("applytojob.com",), r"^/apply/(?:jobs/details/)?(\w{6,})(?:/|$)"),
    (("bamboohr.com",), r"^/careers/(\d+)(?:/|$)"),
    (("lifeattiktok.com", "careers.tiktok.com", "jobs.bytedance.com", "joinbytedance.com", "careers.tiktokusds.com"),
     r"/(?:search|resume|position)/(\d{10,})(?:/|$)"),
    (("directapply.one",), r"^/jobs/(?:view/[^/]+/[^/]+|apply)/([0-9a-f]{40,})(?:/|$)"),
    (("google.com",), r"/jobs/results/(\d+)(?:[-/]|$)"),
))

_ANY_HOST = tuple((family, re.compile(path, re.IGNORECASE)) for family, path in (
    ("successfactors", r"(?:/job/[^/]+|/talentcommunity/apply)/(\d{6,})/?$"),
    ("talentbrew", r"/job/[^/]+/[^/]+/\d+/(\d+)/?$"),
    ("phenom", r"^/[a-z]{2,6}/[a-z]{2}/job/([^/]+)(?:/|$)"),
    ("icims", r"/jobs/(\d+)(?:/|$)"),
))

_LANGUAGE = re.compile(r"^/(?:[a-z]{2}[-_][a-z]{2}|en|fr|de|es)(?=/)", re.IGNORECASE)
_NOT_THE_JOB = re.compile(
    r"^(?:utm_.*|icims|ats|source|src|ref|referrer|gh_src|lever-.*|lang|language|locale|mobile|width|height|in_iframe|"
    r"iframe|gclid|fbclid|jobboardsource|iis|iisn|bid|tm_.*|trid|_.*)$",
    re.IGNORECASE,
)


def _parts(url: str | None):
    try:
        parts = urlsplit(url or "")
        host = (parts.hostname or "").lower().removeprefix("www.")
    except ValueError:
        return None
    return (host, parts.path, parts.query) if host else None


def _on(host: str, known: tuple[str, ...]) -> str | None:
    return next((k for k in known if host == k or host.endswith(f".{k}")), None)


_SMARTRECRUITERS = ("smartrecruiters.com", "smartr.me")
_ONE_CLICK = re.compile(r"^/oneclick-ui/company/([^/]+)/publication/", re.IGNORECASE)


def form_company(url: str | None) -> str | None:
    parts = _parts(url)
    named = _ONE_CLICK.match(parts[1]) if parts and _on(parts[0], _SMARTRECRUITERS) else None
    return named[1].lower() if named else None


def posting_company(url: str | None) -> str | None:
    parts = _parts(url)
    if not parts or not _on(parts[0], _SMARTRECRUITERS) or posting_name(url) is None:
        return None
    return parts[1].split("/")[1].lower()


def posting_name(url: str | None) -> str | None:
    parts = _parts(url)
    if parts is None:
        return None
    host, path, _ = parts
    for hosts, pattern in _SHARED:
        if known := _on(host, hosts):
            m = pattern.search(path)
            return f"{known}/{m[1].lower() if '-' in m[1] else m[1]}" if m else None
    for hosts, pattern in _PER_HOST:
        if _on(host, hosts):
            m = pattern.search(path)
            return f"{host}/{m[1]}" if m else None
    for family, pattern in _ANY_HOST:
        if m := pattern.search(path):
            return f"{host}/{family}/{m[1]}"
    return None


def page_path(url: str | None) -> str:
    parts = _parts(url)
    return _LANGUAGE.sub("", parts[1].rstrip("/").lower()) if parts else ""


def _job_query(query: str) -> dict[str, str]:
    return {k.lower(): v for k, v in parse_qsl(query) if not _NOT_THE_JOB.match(k)}


def same_page(listed: str | None, page: str | None) -> bool:
    a, b = _parts(listed), _parts(page)
    if a is None or b is None or a[0] != b[0] or not page_path(page) or page_path(listed) != page_path(page):
        return False
    want, have = _job_query(a[2]), _job_query(b[2])
    named = {k for k in have if re.search(r"id$|^job|^req|^jid", k)}
    return want.items() <= have.items() and named <= want.keys()
