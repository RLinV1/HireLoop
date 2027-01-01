import asyncio
import datetime
import re
from bisect import bisect_right
from dataclasses import dataclass
from email.utils import parseaddr
from html.parser import HTMLParser
from typing import Literal
from urllib.parse import unquote, urlsplit

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.gmail_connection import GmailConnection
from app.services import gmail, gmail_reading
from app.services.gmail_reading import (
    _LEGAL,
    HIRING_SYSTEMS,
    Email,
    Tracked,
    _names,
    same_company,
)

HOST = re.compile(r"[a-z0-9_-]+(?:\.[a-z0-9_-]+)*")

_CODE = re.compile(r"(?<![\w-])(?:[0-9]{4,8}|(?=[A-Z]*[0-9])[A-Z0-9]{6,8})(?![\w-])")
_PHRASE = re.compile(
    r"(?:\b(?:verification|security|confirmation|access|activation|one[- ]time|[0-9]+[- ]digit)\s+(?:pass[ -]?)?code(?: is\b)?:?"
    r"|(?:^[^\S\n]*|(?<=[.!?] )|\b(?:your|the|this|following)\s+)(?:pass[ -]?)?code(?=[ \t]*:|\s+(?:is|below)\b))",
    re.IGNORECASE | re.MULTILINE)
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+|\n\s*\n")
_PARAGRAPH_END = re.compile(r"\n\s*\n")
_LISTED = {",", "/", "or", "and", ", or", ", and"}
_YEAR = re.compile(r"19[0-9]{2}|20[0-9]{2}")
_TIE = re.compile(r"(?:\s|:|-|\bis\b)*", re.IGNORECASE)
_TIED_AFTER = re.compile(r"[ \t]+is your (?:[\w-]+[ \t]+){0,4}?(?:pass[ -]?)?code\b", re.IGNORECASE)
_INTRODUCED = re.compile(r"(?:\bis|:)\s*$", re.IGNORECASE)
_LABELLED = re.compile(r"\b(?:job|requisition|req|ref|reference|id|number)\.?(?:\s*(?:\bis\b|:))+\s*$", re.IGNORECASE)
_ALONE = re.compile(r"^[^\S\n]*(\S+)[^\S\n]*$", re.MULTILINE)

_WORKDAY = ("myworkday.com", "workday.com")
_SUCCESSFACTORS = ("successfactors.com", "successfactors.eu")
MAIL_OF = {one: (one,) for one in (*HIRING_SYSTEMS, "taleo.net")} | {
    "myworkdayjobs.com": _WORKDAY,
    "myworkdaysite.com": _WORKDAY,
    "successfactors.com": _SUCCESSFACTORS,
    "successfactors.eu": _SUCCESSFACTORS,
    "greenhouse.io": ("greenhouse.io", "greenhouse-mail.io"),
    "workable.com": ("workable.com", "workablemail.com"),
}
_SHARED_ENDING = re.compile(r"(?:com?|org|net|ac|gov|edu)\.[a-z]{2}")
_SYSTEM_MAIL = tuple({mail for mails in MAIL_OF.values() for mail in mails})

LINK_MAX = 2000
_ADDRESS = re.compile(r"https://[!-~]+")
_WRITTEN = re.compile(r"https://[^\s<>\"']+")
_VERIFIES = re.compile(r"verif|activat|confirm", re.IGNORECASE)
_OTHER_WORDS = re.compile(
    r"unsubscribe|opt[ -]?out|preferences|privacy|deactivat|\b(?:help|support|terms|contact|faq)\b", re.IGNORECASE)
_OTHER_PATH = re.compile(
    r"unsubscribe|opt[_-]?out|preferences|privacy|deactivat"
    r"|/(?:help|support|terms|contact|faq|clicks?|track(?:ing)?|redirect|redir)(?:/|$)", re.IGNORECASE)
_TRACKING_HOST = re.compile(r"(?:^|\.)(?:url|e?links?|clicks?|track(?:ing|er)?|trk|redirect|go|e?mail|em)[0-9]*\.")


def setting(row: GmailConnection | None) -> Literal["on", "off"] | None:
    if not gmail.oauth_available():
        return None
    return "on" if row is not None and row.read_codes and row.can_read and row.method == "oauth" else "off"


@dataclass(frozen=True)
class Found:
    code: str
    sender: str
    at: datetime.datetime
    for_page: bool


@dataclass(frozen=True)
class Link:
    url: str
    sender: str
    at: datetime.datetime


def _codes_in(message: Email) -> set[str]:
    text = f"{message.subject}\n\n{message.body}"
    sentences = [found.end() for found in _SENTENCE_END.finditer(text)]
    paragraphs = [found.end() for found in _PARAGRAPH_END.finditer(text)]
    phrases = [found.span() for found in _PHRASE.finditer(text)]
    starts = [start for start, _ in phrases]
    ties = [_TIE.match(text, end).end() for _, end in phrases]
    alone = {found.span(1) for found in _ALONE.finditer(text)}
    near = [{bisect_right(breaks, end - 1) for _, end in phrases} for breaks in (sentences, paragraphs)]
    groups: list[tuple[set[str], list[bool]]] = []
    previous = None
    for found in _CODE.finditer(text):
        start, end = found.span()
        following = bisect_right(starts, start)
        directly = following > 0 and start <= ties[following - 1]
        if _YEAR.fullmatch(found[0]) and not directly:
            continue
        before = text[max(0, start - 40):start]
        later = (following > 0
                 and bisect_right(sentences, phrases[following - 1][1] - 1) == bisect_right(sentences, start)
                 and _INTRODUCED.search(before) is not None and _LABELLED.search(before) is None)
        fits = [
            directly or later or _TIED_AFTER.match(text, end) is not None,
            (start, end) in alone and any(
                bisect_right(breaks, start) + step in held
                for breaks, held in zip((sentences, paragraphs), near) for step in (-1, 0, 1)),
        ]
        if previous is not None and text[previous:start].strip().lower() in _LISTED:
            codes, earlier = groups[-1]
            codes.add(found[0])
            earlier[:] = [one or two for one, two in zip(earlier, fits)]
        else:
            groups.append(({found[0]}, fits))
        previous = end
    for way in range(2):
        codes = set().union(*(codes for codes, fits in groups if fits[way]))
        if codes:
            return codes
    return set()


def code_in(message: Email) -> str | None:
    codes = _codes_in(message)
    return codes.pop() if len(codes) == 1 else None


def _host(sender: str) -> str:
    return parseaddr(sender)[1].rpartition("@")[2].lower()


def _under(host: str, domain: str) -> bool:
    return host == domain or host.endswith(f".{domain}")


def _own(domain: str) -> bool:
    return "." in domain and _SHARED_ENDING.fullmatch(domain) is None


def mail_domains(host: str) -> tuple[str, ...]:
    for site, mails in MAIL_OF.items():
        if _under(host, site):
            return mails
    labels = host.split(".")
    return tuple(filter(_own, (".".join(labels[start:]) for start in range(len(labels)))))


def site_sends(host: str, sender: str) -> bool:
    page, mail = host.lower(), _host(sender)
    for site, mails in MAIL_OF.items():
        if _under(page, site):
            return any(_under(mail, one) for one in mails)
    return (_own(mail) and _under(page, mail)) or (_own(page) and _under(mail, page))


_ORACLE = "oraclecloud.com"
_ORACLE_SITE = re.compile(r"/sites/([^/]+)")


def _posting(url: str) -> tuple[str, str]:
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower().rstrip(".")
    except ValueError:
        return "", ""
    site = _ORACLE_SITE.search(parts.path)
    return host, site[1] if site else ""


def page_jobs(tracked: list[Tracked], url: str) -> list[Tracked]:
    host, site = _posting(url)
    if not host.endswith(f".{_ORACLE}"):
        return []
    found = []
    for job in tracked:
        at, its = _posting(job.url)
        if at == host and (not site or not its or site == its):
            found.append(job)
    return found if len({job.company.strip().casefold() for job in found}) == 1 else []


_PUBLIC_MAIL = (
    "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "icloud.com",
    "me.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "mail.com", "zoho.com", "yandex.com")
_GENERIC_WORDS = {"the", "first", "bank", "american", "united", "national", "general", "global", "new"}


def _from_company(message: Email, job: Tracked) -> bool:
    host = _host(message.sender)
    if not host or any(_under(host, one) for one in (*_SYSTEM_MAIL, *_PUBLIC_MAIL)):
        return False
    company = _LEGAL.sub("", job.company).strip()
    domain = (job.domain or "").lower().removeprefix("www.")
    words = re.findall(r"[^\W_]+", company.casefold())
    written = {one for one in ("".join(words), *words[:1]) if len(one) >= 3 and one not in _GENERIC_WORDS}
    return (_names(company, parseaddr(message.sender)[0]) or (bool(domain) and _under(host, domain))
            or not written.isdisjoint(host.split(".")[:-1]))


def pick(
    messages: list[Email], host: str, since: datetime.datetime, tracked: list[Tracked] | None = None,
    here: list[Tracked] | None = None,
) -> Found | Literal["none", "several"]:
    newest: dict[str, Found | None] = {}
    for message in sorted(messages, key=lambda one: one.at):
        if message.at < since:
            continue
        for_page = site_sends(host, message.sender) or any(_from_company(message, job) for job in here or ())
        if not for_page and (tracked is None or not (
                any(_under(_host(message.sender), one) for one in _SYSTEM_MAIL)
                or any(same_company(message, job) for job in tracked))):
            continue
        codes = _codes_in(message)
        if codes:
            newest[parseaddr(message.sender)[1].lower()] = (
                Found(codes.pop(), message.sender, message.at, for_page) if len(codes) == 1 else None)
    found = [one for one in newest.values() if one]
    if len(found) > 1:
        return "several"
    return found[0] if found else "none"


class _Anchors(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.found: list[tuple[str, list[str]]] = []
        self.inside = False

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.found.append((dict(attrs).get("href") or "", []))
            self.inside = True

    def handle_endtag(self, tag):
        if tag == "a":
            self.inside = False

    def handle_data(self, data):
        if self.inside:
            self.found[-1][1].append(data)


def _anchors(markup: str) -> list[tuple[str, str]]:
    parser = _Anchors()
    parser.feed(markup)
    parser.close()
    return [(address, "".join(words)) for address, words in parser.found]


def _written(body: str) -> list[tuple[str, str]]:
    found, before = [], ""
    for line in filter(str.strip, body.splitlines()):
        end = 0
        for link in _WRITTEN.finditer(line):
            words = line[end:link.start()]
            found.append((link[0].rstrip(".,;:!?)]}"), words if re.search(r"\w", words) else before))
            before, end = "", link.end()
        if not end:
            before = line
    return found


def _system(host: str) -> tuple[str, ...] | None:
    return next((mails for site, mails in MAIL_OF.items() if _under(host, site)), None)


def _link_host_fits(host: str, page: str) -> bool:
    if host == page:
        return True
    if _under(page, "myworkdayjobs.com") or _TRACKING_HOST.search(host):
        return False
    return _system(page) is not None and _system(host) == _system(page)


def _verifies(address: str, words: str, page: str) -> bool:
    if len(address) > LINK_MAX or not _ADDRESS.fullmatch(address):
        return False
    try:
        parts = urlsplit(address)
    except ValueError:
        return False
    host = parts.netloc.lower()
    if not HOST.fullmatch(host) or "xn--" in host or not _link_host_fits(host, page):
        return False
    rest = unquote(unquote(address[len("https://") + len(host):]))
    if "//" in rest or "\\" in rest:
        return False
    path = unquote(parts.path)
    return (_VERIFIES.search(words) or _VERIFIES.search(path)) is not None and not (
        _OTHER_WORDS.search(words) or _OTHER_PATH.search(path))


def link_for(messages: list[Email], host: str, since: datetime.datetime) -> Link | None:
    page = host.lower()
    newest: dict[str, tuple[set[str], Email]] = {}
    for message in sorted(messages, key=lambda one: one.at):
        if message.at < since or not site_sends(page, message.sender):
            continue
        links = (
            {address for address, words in _anchors(message.markup) if _verifies(address, words, page)}
            or {address for address, words in _written(message.body) if _verifies(address, words, page)})
        if links:
            newest[parseaddr(message.sender)[1].lower()] = links, message
    found = {address: message for links, message in newest.values() for address in links}
    if len(found) != 1:
        return None
    [(address, message)] = found.items()
    return Link(address, message.sender, message.at)


async def look(
    db: AsyncSession, row: GmailConnection, host: str, since: datetime.datetime, wide: bool, page: str = "",
) -> Found | Link | Literal["none", "several"]:
    query = "-from:me -in:chats"
    domains = mail_domains(host)
    if not wide and not domains:
        return "none"
    refresh = gmail.decrypt(row.secret)
    tracked = await gmail_reading._tracked(db, row.applicant_id) if wide or _under(host, _ORACLE) else []
    here = page_jobs(tracked, page)
    if not wide and not here:
        query += f" from:({' OR '.join(domains)})"
    await db.commit()
    messages = [one async for one in gmail_reading._new_messages(
        await gmail.access_token(refresh), since, set(), query=query, most=20)]
    found = pick(messages, host, since, tracked if wide else None, here)
    if wide and found == "none":
        return await asyncio.to_thread(link_for, messages, host, since) or found
    return found
