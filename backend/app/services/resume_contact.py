"""
The contact details an uploaded resume shows in its header: name, email,
phone, place and links, and the bank as one resume shows it
(docs/extension-resume.md, "Filling from the resume"). Pure: reads the
upload's stored text, never a model.

The extension fills a form's name and contact fields from the resume the
form gets, so what it types matches the file it attaches. A field the header
does not show stays None, and the caller keeps the profile's value.
"""

import re
import uuid
from collections.abc import Mapping
from dataclasses import dataclass

from app.services.ats_score import SECTION_NAMES
from app.services.bank import Bank

_HEADING_RE = re.compile(
    rf"^\W*(?:{'|'.join(SECTION_NAMES.values())}|certifications?|leadership|awards|publications)\W*$", re.IGNORECASE)
# Only the top of the page is the header; a contact line further down
# (a reference's email) is someone else's.
HEADER_LINES = 8

_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)")
_URL_RE = re.compile(r"(?:https?://)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?:/[\w./%-]*)?", re.IGNORECASE)
_LINKEDIN_RE = re.compile(r"(?:https?://)?(?:[\w-]+\.)?linkedin\.com/in/[\w%-]+/?", re.IGNORECASE)
_GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[\w-]+/?", re.IGNORECASE)
_SPLIT_RE = re.compile(r"\s*(?:\||•|·|◦|▪|♦|⋄|–\s|—|\t|\s{3,})\s*")
_NAME_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ.'’-]*(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ.'’-]*){1,3}$")
_PLACE_RE = re.compile(r"^[A-Z][A-Za-zÀ-ÿ .'-]{1,30},\s*[A-Z][A-Za-z .]{1,25}(?:\s+\d{5})?$")
# Words a header's first line may hold that are no one's name.
_NOT_NAME = re.compile(r"\b(resume|curriculum|vitae|cv|page|engineer|developer|student|analyst)\b", re.IGNORECASE)


@dataclass(frozen=True)
class Contact:
    name: str | None = None
    first_name: str | None = None
    middle_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None


def _header(raw_text: str) -> list[str]:
    lines = []
    for line in (raw_text or "").splitlines():
        line = line.strip()
        if not line:
            continue
        if _HEADING_RE.match(line):
            break
        lines.append(line)
        if len(lines) >= HEADER_LINES:
            break
    return lines


def _https(url: str) -> str:
    url = url.rstrip("/.,;")
    return url if url.lower().startswith(("http://", "https://")) else f"https://{url}"


def _name(lines: list[str]) -> tuple[str | None, str | None, str | None, str | None]:
    for line in lines[:3]:
        first_part = _SPLIT_RE.split(line)[0].strip()
        if "@" in first_part or any(c.isdigit() for c in first_part) or _NOT_NAME.search(first_part):
            continue
        if not _NAME_RE.match(first_part):
            continue
        words = first_part.split()
        if first_part.isupper() or first_part.islower():
            words = [w[:1].upper() + w[1:].lower() for w in words]
        name = " ".join(words)
        middle = " ".join(words[1:-1]) or None
        return name, words[0], middle, words[-1]
    return None, None, None, None


def read_contact(raw_text: str | None) -> Contact:
    """The header's contact details; each one None when it shows none."""
    lines = _header(raw_text or "")
    if not lines:
        return Contact()
    text = "\n".join(lines)
    name, first, middle, last = _name(lines)
    email = m.group(0) if (m := _EMAIL_RE.search(text)) else None
    # Digits inside an email or a web address are no phone number: a test
    # address such as jordan.rivera.1797067080756@example.com read as one
    # (live Ashby run, 2026-12-12).
    bare = _URL_RE.sub(" ", _EMAIL_RE.sub(" ", text))
    phone = m.group(0).strip() if (m := _PHONE_RE.search(bare)) else None
    linkedin = _https(m.group(0)) if (m := _LINKEDIN_RE.search(text)) else None
    github = _https(m.group(0)) if (m := _GITHUB_RE.search(text)) else None
    portfolio = None
    place = None
    for line in lines:
        for part in _SPLIT_RE.split(line):
            part = part.strip()
            if not part:
                continue
            if place is None and _PLACE_RE.match(part) and "@" not in part:
                place = part
            url = _URL_RE.fullmatch(part)
            if (portfolio is None and url and "@" not in part and "." in part
                    and not _LINKEDIN_RE.search(part) and not _GITHUB_RE.search(part)):
                portfolio = _https(part)
    return Contact(
        name=name, first_name=first, middle_name=middle, last_name=last, email=email, phone=phone,
        location=place, linkedin_url=linkedin, github_url=github, portfolio_url=portfolio,
    )


def bank_for_resume(
    bank: Bank, kind: str, resume_id: uuid.UUID,
    shown_entries: Mapping[uuid.UUID, int] | None = None, shown_skills: Mapping[uuid.UUID, int] | None = None,
) -> Bank:
    """The experience bank as one resume shows it (docs/extension-resume.md):
    an upload's own entries and skills (ADR 0004), or the entries and skills
    a built resume shows, in its order. A resume that shows no entry (an
    upload whose reading found none) answers the whole bank, so a form's job
    and school fields are never left empty only because of the pick."""
    if kind == "uploaded":
        entries = [e for e in bank.entries if e.row.resume_id == resume_id]
        skills = [s for s in bank.skills if s.resume_id == resume_id]
    else:
        shown_entries = shown_entries or {}
        shown_skills = shown_skills or {}
        entries = sorted((e for e in bank.entries if e.row.id in shown_entries), key=lambda e: shown_entries[e.row.id])
        skills = sorted((s for s in bank.skills if s.id in shown_skills), key=lambda s: shown_skills[s.id])
    if not entries:
        return bank
    return Bank(entries=entries, skills=skills or bank.skills, sections=bank.sections)
