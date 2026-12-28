import datetime
import re
from bisect import bisect_right
from dataclasses import dataclass
from email.utils import parseaddr
from typing import Literal

from app.services.gmail_reading import HIRING_SYSTEMS, Email, Tracked, same_company

_CODE = re.compile(r"(?<![\w-])(?:[0-9]{4,8}|(?=[A-Z]*[0-9])[A-Z0-9]{6,8})(?![\w-])")
_PHRASE = re.compile(
    r"(?:\b(?:verification|security|confirmation|access|activation|one-time)\s+(?:pass)?code(?: is\b)?:?"
    r"|(?<!zip )(?<!postal )\b(?:pass)?code(?: is\b:?|:))", re.IGNORECASE)
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+|\n\s*\n")
_PARAGRAPH_END = re.compile(r"\n\s*\n")
_LISTED = {",", "/", "or", "and", ", or", ", and"}
_YEAR = re.compile(r"19[0-9]{2}|20[0-9]{2}")
_TIE = re.compile(r"(?:\s|:|\bis\b)*", re.IGNORECASE)
_TIED_AFTER = re.compile(r"[ \t]+is your (?:[\w-]+[ \t]+){0,4}?(?:pass)?code\b", re.IGNORECASE)
_OTHER_LABEL = re.compile(
    r"(?:(?:\b(?:job|requisition|req|ref|reference|id)(?: (?:code|id|number|no))?|\bno(?=\.))\b|#)[\s:#.]*$", re.IGNORECASE)
_ALONE = re.compile(r"^[^\S\n]*(\S+)[^\S\n]*$", re.MULTILINE)
_STATE = re.compile(r"\b[A-Z]{2}[ \t]+$")
_DURATION = re.compile(r"\s*(?:minute|hour|day|second)s?\b", re.IGNORECASE)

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
_SYSTEM_MAIL = tuple({mail for mails in MAIL_OF.values() for mail in mails})


@dataclass(frozen=True)
class Found:
    code: str
    sender: str
    at: datetime.datetime
    for_page: bool


def _near(breaks: list[int], phrases: list[tuple[int, int]], position: int) -> bool:
    here = bisect_right(breaks, position)
    return any(abs(bisect_right(breaks, start) - here) <= 1 for start, _ in phrases)


def _codes_in(message: Email) -> set[str]:
    text = f"{message.subject}\n\n{message.body}"
    sentences = [found.end() for found in _SENTENCE_END.finditer(text)]
    paragraphs = [found.end() for found in _PARAGRAPH_END.finditer(text)]
    phrases = [found.span() for found in _PHRASE.finditer(text)]
    starts = [start for start, _ in phrases]
    alone = {found.span(1) for found in _ALONE.finditer(text)}
    groups: list[tuple[set[str], list[bool]]] = []
    previous = None
    for found in _CODE.finditer(text):
        start, end = found.span()
        before = text[max(0, start - 40):start]
        if (_OTHER_LABEL.search(before) or _DURATION.match(text, end)
                or (len(found[0]) == 5 and _STATE.search(before))):
            continue
        following = bisect_right(starts, start)
        after_phrase = following > 0 and _TIE.fullmatch(text, phrases[following - 1][1], start) is not None
        if _YEAR.fullmatch(found[0]) and not after_phrase:
            continue
        around = phrases[max(0, following - 2):following + 2]
        near = _near(sentences, around, start)
        fits = [
            after_phrase or _TIED_AFTER.match(text, end) is not None,
            (start, end) in alone and (near or _near(paragraphs, around, start)),
            near,
        ]
        if previous is not None and text[previous:start].strip().lower() in _LISTED:
            codes, earlier = groups[-1]
            codes.add(found[0])
            earlier[:] = [one or two for one, two in zip(earlier, fits)]
        else:
            groups.append(({found[0]}, fits))
        previous = end
    for step in range(3):
        codes = set().union(*(codes for codes, fits in groups if fits[step]))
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


def site_sends(host: str, sender: str) -> bool:
    page, mail = host.lower(), _host(sender)
    for site, mails in MAIL_OF.items():
        if _under(page, site):
            return any(_under(mail, one) for one in mails)
    return ("." in mail and _under(page, mail)) or ("." in page and _under(mail, page))


def pick(
    messages: list[Email], host: str, since: datetime.datetime, tracked: list[Tracked] | None = None,
) -> Found | Literal["none", "several"]:
    newest: dict[str, Found | None] = {}
    for message in sorted(messages, key=lambda one: one.at):
        if message.at < since:
            continue
        for_page = site_sends(host, message.sender)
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
