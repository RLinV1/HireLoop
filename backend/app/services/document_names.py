import re
import unicodedata
import uuid
from collections.abc import Iterable

from sqlalchemy import select, union_all
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.built_resume import Built_Resume
from app.models.cover_letters import Cover_Letter
from app.models.documents import Student_Document
from app.models.resume import Resume
from app.queries.applicant_lock import lock_applicant

_FILE = re.compile(r"(.+?)(\.[A-Za-z0-9]{1,10})?")
_COUNTED = re.compile(r"(.*\S)_([1-9]\d?)")


def _key(name: str) -> str:
    return unicodedata.normalize("NFKC", name).strip().casefold()


def numbered(name: str, taken: Iterable[str], *, limit: int, file: bool = False) -> str:
    used = {_key(n) for n in taken}
    match = _FILE.fullmatch(name) if file else None
    stem, ext = (match[1], match[2] or "") if match else (name, "")

    def fitted(suffix: str) -> str:
        return stem[: limit - len(suffix) - len(ext)].rstrip() + suffix + ext

    candidate, n = fitted(""), 2
    if counted := _COUNTED.fullmatch(stem):
        if _key(candidate) in used:
            stem, n = counted[1], int(counted[2]) + 1
    while _key(candidate) in used:
        candidate = fitted(f"_{n}")
        n += 1
    return candidate


async def free_name(
    session: AsyncSession,
    applicant_id: uuid.UUID,
    name: str,
    *,
    limit: int,
    file: bool = False,
    replacing: str | None = None,
    also: Iterable[str] = (),
) -> str:
    await lock_applicant(session, applicant_id)
    names = list(await session.scalars(union_all(
        select(Resume.original_filename).where(
            Resume.applicant_id == applicant_id, Resume.original_filename.is_not(None)),
        select(Built_Resume.name).where(Built_Resume.applicant_id == applicant_id),
        select(Cover_Letter.name).where(Cover_Letter.applicant_id == applicant_id),
        select(Student_Document.original_filename).where(Student_Document.applicant_id == applicant_id),
    )))
    if replacing in names:
        names.remove(replacing)
    return numbered(name, [*names, *also], limit=limit, file=file)
