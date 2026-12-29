import datetime
import re
from bisect import bisect_right
from dataclasses import dataclass
from email.utils import parseaddr
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.gmail_connection import GmailConnection
from app.services import gmail, gmail_reading
from app.services.gmail_reading import HIRING_SYSTEMS, Email, Tracked, same_company

HOST = re.compile(r"[a-z0-9_-]+(?:\.[a-z0-9_-]+)*")

_CODE = re.compile(r"(?<![\w-])(?:[0-9]{4,8}|(?=[A-Z]*[0-9])[A-Z0-9]{6,8})(?![\w-])")
_PHRASE = re.compile(
    r"(?:\b(?:verification|security|confirmation|access|activation|one[- ]time|[0-9]+[- ]digit)\s+(?:pass)?code(?: is\b)?:?"
    r"|(?:^[^\S\n]*|(?<=[.!?] )|\b(?:your|the|this|following)\s+)(?:pass)?code(?=[ \t]*:|\s+(?:is|below)\b))",
    re.IGNORECASE | re.MULTILINE)
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+|\n\s*\n")
_PARAGRAPH_END = re.compile(r"\n\s*\n")
_LISTED = {",", "/", "or", "and", ", or", ", and"}
_YEAR = re.compile(r"19[0-9]{2}|20[0-9]{2}")
_TIE = re.compile(r"(?:\s|:|-|\bis\b)*", re.IGNORECASE)
_TIED_AFTER = re.compile(r"[ \t]+is your (?:[\w-]+[ \t]+){0,4}?(?:pass)?code\b", re.IGNORECASE)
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


def setting(row: GmailConnection | None) -> Literal["on", "off"] | None:
    if not gmail_reading.available():
        return None
    return "on" if row is not None and row.read_codes and row.method == "oauth" else "off"


@dataclass(frozen=True)
class Found:
    code: str
    sender: str
    at: datetime.datetime
    for_page: bool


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


async def look(
    db: AsyncSession, row: GmailConnection, host: str, since: datetime.datetime, wide: bool,
) -> Found | Literal["none", "several"]:
    query = "-from:me -in:chats"
    if not wide:
        domains = mail_domains(host)
        if not domains:
            return "none"
        query += f" from:({' OR '.join(domains)})"
    refresh = gmail.decrypt(row.secret)
    tracked = await gmail_reading._tracked(db, row.applicant_id) if wide else None
    await db.commit()
    messages = [one async for one in gmail_reading._new_messages(
        await gmail._access_token(refresh), since, set(), query=query, most=20)]
    return pick(messages, host, since, tracked)
