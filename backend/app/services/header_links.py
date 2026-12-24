"""The links behind a resume header's words ("LinkedIn | GitHub"), written into its text.

A PDF or Word file keeps a link's address beside the text, so the text alone
says "LinkedIn" and the profile got no link (2026-12-24). A LinkedIn profile
and a GitHub user are taken by their address; any other site only when it
shares a line with one of them or with an email or phone link.
"""

import re
from collections.abc import Iterable
from typing import NamedTuple

from app.utils.resume_parser import HEADER_LINES, section_of

_LINKEDIN = re.compile(r"https?://(?:[a-z]{2,3}\.)?linkedin\.com/in/([\w%.-]+)/?(?:[?#]\S*)?", re.IGNORECASE)
_GITHUB = re.compile(r"https?://(?:www\.)?github\.com/([\w-]+)/?(?:[?#]\S*)?", re.IGNORECASE)
_SITE = re.compile(r"https?://[\w.-]+\.[a-z]{2,}(?::\d+)?(?:/[^\s|,;<>\"']*)?", re.IGNORECASE)
_CONTACT = re.compile(r"(?:mailto|tel):", re.IGNORECASE)
_HOSTS = re.compile(r"https?://(?:[\w-]+\.)*(?:linkedin|github)\.com(?:[/:?#]|$)", re.IGNORECASE)
_SAME_LINE = 4
_WORDS = {
    "linkedin": r"linked\s?in(?:\s+profile)?",
    "github": r"git\s?hub(?:\s+profile)?",
    "site": r"(?:personal\s+)?(?:portfolio|web\s?site)",
}


class HeaderLink(NamedTuple):
    uri: str
    line: float


def _addresses(links: list[HeaderLink]) -> dict[str, str]:
    found: dict[str, str] = {}
    lines: list[float] = []
    for uri, line in links:
        if match := _LINKEDIN.fullmatch(uri):
            found.setdefault("linkedin", f"https://www.linkedin.com/in/{match.group(1)}")
        elif match := _GITHUB.fullmatch(uri):
            found.setdefault("github", f"https://github.com/{match.group(1)}")
        elif not _CONTACT.match(uri):
            continue
        lines.append(line)
    for uri, line in links:
        if _SITE.fullmatch(uri) and not _HOSTS.match(uri) and any(abs(line - at) <= _SAME_LINE for at in lines):
            found.setdefault("site", uri)
    return found


def _bare(uri: str) -> str:
    return re.sub(r"^https?://(?:www\.)?", "", uri).rstrip("/").lower()


def with_header_links(text: str, links: Iterable[HeaderLink]) -> str:
    """`text` with each address in place of its word above the first heading,
    or at the end of the contact line where no word names it."""
    found = _addresses(list(links))
    lines = text.splitlines()
    header = []
    for at, line in enumerate(lines):
        if not line.strip():
            continue
        if section_of(line.strip()):
            break
        header.append(at)
        if len(header) > HEADER_LINES:
            return text
    else:
        return text
    if not found or not header:
        return text
    contact = next((at for at in header if "@" in lines[at]), header[-1])
    for kind, uri in found.items():
        if any(_bare(uri) in lines[at].lower() for at in header):
            continue
        word = re.compile(rf"(?<![\w./@-]){_WORDS[kind]}(?![\w./:@-])", re.IGNORECASE)
        for at in header:
            lines[at], swapped = word.subn(lambda _, uri=uri: uri, lines[at], count=1)
            if swapped:
                break
        else:
            lines[contact] += f" | {uri}"
    return "\n".join(lines)
