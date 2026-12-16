"""
A student's uploaded files: resumes, sent resumes and documents.

All live in the `Resume` Storage bucket under the student's folder, or, in
development, as `local:<applicant_id>/<file name>` in LOCAL_FILES_DIR (services/local_files.py),
which is never sent to or removed from Storage. `read` and `remove` take
either, so a route never checks for a local file itself. They take the
route's `get_supabase` (called only for a Storage path), so a test patches
Storage where the route looks it up.
"""

import asyncio
import logging
import unicodedata
from collections.abc import Callable
from pathlib import PurePosixPath
from urllib.parse import quote

from app.services import local_files

logger = logging.getLogger(__name__)

BUCKET = "Resume"

MIME_TYPES = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


async def read(get_supabase: Callable, storage_path: str) -> bytes | None:
    """The file's bytes. None for a local file that isn't there; a Storage
    failure raises."""
    if local_files.is_local(storage_path):
        return local_files.read(storage_path)
    return await asyncio.to_thread(get_supabase().storage.from_(BUCKET).download, storage_path)


async def remove(get_supabase: Callable, storage_path: str, message: str) -> None:
    """Best effort: a file left behind is orphaned, but no data is lost. A
    failure is logged with `message`."""
    if local_files.is_local(storage_path):
        return
    try:
        await asyncio.to_thread(get_supabase().storage.from_(BUCKET).remove, [storage_path])
    except Exception:
        logger.exception(message, extra={"storage_path": storage_path})


def media_type(storage_path: str) -> str:
    return MIME_TYPES.get(PurePosixPath(storage_path).suffix.lower(), "application/octet-stream")


NAME_MAX = 255


def upload_name(filename: str | None) -> str | None:
    """The name an upload is kept and shown under: the browser's own, without
    a folder path or control characters, at most NAME_MAX characters with its
    extension kept. None when nothing is left."""
    name = (filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(c for c in name if c.isprintable()).strip()
    if len(name) > NAME_MAX:
        stem, dot, ext = name.rpartition(".")
        ext = f"{dot}{ext}" if dot and stem and len(ext) <= 10 else ""
        name = name[: NAME_MAX - len(ext)].rstrip() + ext
    return name or None


def attachment(filename: str) -> str:
    """A Content-Disposition that downloads the file under `filename`, any name
    a student uploads (RFC 6266): `filename*` carries it in UTF-8, `filename`
    a plain-ASCII stand-in for an old client."""
    ascii_name = unicodedata.normalize("NFKD", filename).encode("ascii", "ignore").decode()
    ascii_name = "".join(c if c.isprintable() and c not in '"\\' else "_" for c in ascii_name)
    return f"attachment; filename=\"{ascii_name or 'file'}\"; filename*=UTF-8''{quote(filename, safe='')}"
