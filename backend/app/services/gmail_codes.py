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
_LISTED = {",", "/", "or", "and", ", or", ", and"}
_YEAR = re.compile(r"19[0-9]{2}|20[0-9]{2}")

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


def code_in(message: Email) -> str | None:
    text = f"{message.subject}\n\n{message.body}"
    breaks = [found.end() for found in _SENTENCE_END.finditer(text)]
    phrases = [found.span() for found in _PHRASE.finditer(text)]
    starts = [start for start, _ in phrases]
    groups: list[tuple[set[str], float]] = []
    previous = None
    for found in _CODE.finditer(text):
        following = bisect_right(starts, found.start())
        if _YEAR.fullmatch(found[0]) and (
                not following or text[phrases[following - 1][1]:found.start()].strip(": \t\r\n\xa0")):
            continue
        sentence = bisect_right(breaks, found.start())
        gap = min((
            max(found.start() - end, start - found.end())
            for start, end in phrases[max(0, following - 1):following + 1]
            if abs(bisect_right(breaks, start) - sentence) <= 1), default=float("inf"))
        if previous is not None and text[previous:found.start()].strip().lower() in _LISTED:
            codes, nearest = groups.pop()
            groups.append((codes | {found[0]}, min(nearest, gap)))
        else:
            groups.append(({found[0]}, gap))
        previous = found.end()
    best = min((gap for _, gap in groups), default=float("inf"))
    if best == float("inf"):
        return None
    closest = set().union(*(codes for codes, gap in groups if gap == best))
    return closest.pop() if len(closest) == 1 else None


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
    newest: dict[str, Found] = {}
    for message in sorted(messages, key=lambda one: one.at):
        if message.at < since:
            continue
        for_page = site_sends(host, message.sender)
        if not for_page and (tracked is None or not (
                any(_under(_host(message.sender), one) for one in _SYSTEM_MAIL)
                or any(same_company(message, job) for job in tracked))):
            continue
        code = code_in(message)
        if code:
            newest[parseaddr(message.sender)[1].lower()] = Found(code, message.sender, message.at, for_page)
    if len(newest) > 1:
        return "several"
    return next(iter(newest.values()), "none")
