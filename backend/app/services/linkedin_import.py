"""LinkedIn's Connections.csv export, read into rows (docs/connections.md,
"People you know"). Pure: the file is what the applicant uploaded; nothing is
fetched. The email column is never read."""

from __future__ import annotations

import csv
import datetime
import io
from urllib.parse import urlsplit

from app.auto_apply.briefs import company_key

MAX_BYTES = 5 * 1024 * 1024
MAX_ROWS = 30_000
MAX_NAME = 200
MAX_COMPANY = 200
MAX_POSITION = 300
MAX_URL = 500

_COLUMNS = ("first name", "last name", "url", "company", "position", "connected on")
NOT_THE_EXPORT = (
    "That isn't LinkedIn's Connections.csv. Unzip the download and choose Connections.csv."
)


class BadFile(ValueError):
    def __init__(self, message: str, status: int = 422) -> None:
        super().__init__(message)
        self.status = status


def parse(data: bytes) -> list[dict]:
    if len(data) > MAX_BYTES:
        raise BadFile("The file must be 5 MB or less.", 413)
    try:
        lines = csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
        columns = _header(lines)
        rows: list[dict] = []
        for line in lines:
            row = _row(line, columns)
            if row is None:
                continue
            if len(rows) == MAX_ROWS:
                raise BadFile(f"The file has more than {MAX_ROWS:,} connections.", 413)
            rows.append(row)
    except (UnicodeDecodeError, csv.Error):
        raise BadFile(NOT_THE_EXPORT) from None
    if not rows:
        raise BadFile("That file lists no connections, so nothing was changed.")
    return rows


def _header(lines) -> dict[str, int]:
    for line in lines:
        names = [cell.strip().casefold() for cell in line]
        if all(column in names for column in _COLUMNS):
            return {column: names.index(column) for column in _COLUMNS}
    raise BadFile(NOT_THE_EXPORT)


def _row(line: list[str], columns: dict[str, int]) -> dict | None:
    def cell(column: str) -> str:
        at = columns[column]
        value = line[at] if at < len(line) else ""
        if not value.isprintable():
            value = "".join(c if c.isprintable() else " " for c in value)
        return " ".join(value.split())

    name = f"{cell('first name')} {cell('last name')}".strip()[:MAX_NAME]
    if not name:
        return None
    company = cell("company")[:MAX_COMPANY]
    return {
        "name": name,
        "profile_url": _profile_url(cell("url")),
        "company": company,
        "company_key": company_key(company),
        "position": cell("position")[:MAX_POSITION],
        "connected_on": _date(cell("connected on")),
    }


def _profile_url(value: str) -> str | None:
    if len(value) > MAX_URL or " " in value:
        return None
    try:
        parts = urlsplit(value)
    except ValueError:
        return None
    return value if parts.scheme == "https" and parts.netloc.lower() == "www.linkedin.com" else None


def _date(value: str) -> datetime.date | None:
    try:
        return datetime.datetime.strptime(value, "%d %b %Y").replace(tzinfo=datetime.UTC).date()
    except ValueError:
        return None
