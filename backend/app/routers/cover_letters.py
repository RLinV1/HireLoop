"""The cover-letter library under /applicants/{applicant_id}/letters
(docs/cover_letters.md). Not the written answers that are cover letters
(`GET /applicants/{id}/cover-letters`, pasted_answers.py), which stay as they are.

GET    .../letters                 [Letter], last changed first.
POST   .../letters/upload          multipart `file` (PDF, DOCX or TXT, under 5 MB)
                                   and optional form field `name`. 201 Letter.
                                   Its text is read from the file; the file is
                                   kept in the `Resume` bucket under
                                   `<applicant_id>/cover-letters/`. 409 for a
                                   letter with the same text (detail
                                   {"message", "letter_id", "name"}) and at 20
                                   uploads; 413 over 5 MB; 400 another type.
POST   .../letters                 {name, text, job_id?, company?, title?}:
                                   a letter the applicant typed. 201 Letter.
POST   .../letters/generate        GenerateIn -> Letter. The writer is the
                                   applicant's setting unless the body names
                                   one: `local` writes now (429 at the daily
                                   cap, 502 when the model is down, nothing
                                   kept), `claude` returns a `pending` letter
                                   their Claude fills over MCP.
GET    .../letters/{id}            Letter.
PATCH  .../letters/{id}            {name?, text?, is_default?, job_id?}. A new
                                   text marks the letter `edited`. One default
                                   at a time. 409 on a letter not ready.
DELETE .../letters/{id}            204; removes the stored file.
GET    .../letters/{id}/download   ?format=txt|docx|pdf|original -> the file.
                                   `original` is the uploaded file as it was;
                                   `pdf` needs Tectonic (501 without it).

Applicant accounts only, and only their own id (assert_applicant_owns). The
extension's own routes for letters are in routers/autofill.py.
"""

import asyncio
import logging
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Response, UploadFile
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from workit_scout.llm import LLM

from app.db import get_session, get_supabase
from app.deps import assert_applicant_owns, get_current_account
from app.models.claude_requests import Claude_Request
from app.models.cover_letters import Cover_Letter
from app.queries import cover_letters as queries
from app.queries.applicant_lock import lock_applicant
from app.schemas.auth import AuthenticatedAccount
from app.schemas.cover_letters import GenerateIn, Letter, LetterIn, LetterPatch
from app.services import cover_letters as letters
from app.services import document_names, letter_writer, postings, stored_files
from app.services.models import get_large_llm
from app.services.stored_files import BUCKET
from app.services.text_extraction import UploadRejected

router = APIRouter(tags=["cover-letters"])
logger = logging.getLogger(__name__)


def _duplicate(letter: Cover_Letter) -> HTTPException:
    return HTTPException(409, {
        "message": f"Duplicate cover letter found: {letter.name}",
        "letter_id": str(letter.id),
        "name": letter.name,
    })


async def _mine(db: AsyncSession, applicant_id: uuid.UUID, letter_id: uuid.UUID) -> Cover_Letter:
    row = await queries.get_letter(db, applicant_id, letter_id)
    if row is None:
        raise HTTPException(404, "Cover letter not found")
    return row


async def _remove_file(storage_path: str) -> None:
    await stored_files.remove(get_supabase, storage_path, "Failed to remove a cover letter file from Storage")


async def generated(db: AsyncSession, account: AuthenticatedAccount, body: GenerateIn, llm: LLM) -> Letter:
    """`letter_writer.generate`, committed and as the API's answer. Shared with
    POST /autofill/cover-letter."""
    try:
        row = await letter_writer.generate(db, account, body, llm)
    except letter_writer.LetterError as exc:
        await db.rollback()
        raise HTTPException(exc.status, exc.detail) from exc
    await db.commit()
    await db.refresh(row)
    return await letter_writer.view(db, row)


async def letter_file(db: AsyncSession, letter: Cover_Letter, fmt: str) -> Response:
    """The letter as a download in `fmt`. Shared with GET /autofill/cover-letter/{id}/file."""
    if fmt == "original":
        if not letter.storage_path:
            raise HTTPException(404, "This letter has no uploaded file.")
        try:
            data = await stored_files.read(get_supabase, letter.storage_path)
        except Exception:
            logger.exception("Failed to download a cover letter", extra={"storage_path": letter.storage_path})
            raise HTTPException(502, "Could not open the file")
        if data is None:
            raise HTTPException(404, "The file is gone.")
        suffix = "." + letter.storage_path.rsplit(".", 1)[-1]
        ext = suffix.lstrip(".")
        mime = letters.TXT_MIME if suffix == ".txt" else stored_files.media_type(letter.storage_path)
        return Response(data, media_type=mime, headers={
            "Content-Disposition": stored_files.attachment(letters.download_name(letter.name, ext))})
    if letter.status != "ready" or not letter.text.strip():
        raise HTTPException(409, "This letter has no text yet.")
    ext, mime = letters.FORMATS[fmt]
    try:
        data = await letters.render(letter.text, fmt)
    except letters.PdfUnavailable:
        raise HTTPException(501, "PDF is not available on this server: the PDF maker (Tectonic) is not installed. "
                                 "Download the Word or text file instead.")
    return Response(data, media_type=mime, headers={
        "Content-Disposition": stored_files.attachment(letters.download_name(letter.name, ext))})


@router.get("/applicants/{applicant_id}/letters", response_model=list[Letter])
async def list_letters(
    applicant_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> list[Letter]:
    assert_applicant_owns(account, applicant_id)
    await letter_writer.expire_pending(db, applicant_id)
    await db.commit()
    return await letter_writer.views(db, await queries.list_letters(db, applicant_id))


@router.post("/applicants/{applicant_id}/letters/upload", response_model=Letter, status_code=201)
async def upload_letter(
    applicant_id: uuid.UUID,
    file: UploadFile,
    name: str | None = Form(None, max_length=200),
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> Letter:
    assert_applicant_owns(account, applicant_id)
    try:
        contents, ext, mime = await letters.read_upload(file)
    except UploadRejected as exc:
        raise HTTPException(exc.status, str(exc)) from exc
    # The text always comes from the file, never from the client. Checked
    # before the Storage upload, so a duplicate or a sixth-past-cap leaves no file.
    text = await letters.extract(contents, ext)
    digest = letters.text_hash(text) or letters.file_hash(contents)
    # Uploads sent at once are counted in turn (routers/CLAUDE.md); the lock ends with the commit.
    await lock_applicant(db, applicant_id)
    if (same := await queries.by_hash(db, applicant_id, digest)) is not None:
        raise _duplicate(same)
    if await queries.count_uploads(db, applicant_id) >= letters.MAX_UPLOADS:
        raise HTTPException(409, f"You can keep {letters.MAX_UPLOADS} uploaded cover letters. Delete one first.")

    letter_id = uuid.uuid4()
    storage_path = f"{applicant_id}/cover-letters/{letter_id}{ext}"
    try:
        await asyncio.to_thread(
            get_supabase().storage.from_(BUCKET).upload, storage_path, contents, {"content-type": mime})
    except Exception:
        logger.exception("Storage upload failed", extra={"storage_path": storage_path})
        raise HTTPException(502, "File upload failed")

    filename = file.filename or f"cover letter{ext}"
    stem = filename.rsplit(".", 1)[0] if "." in filename else filename
    row = Cover_Letter(
        id=letter_id, applicant_id=applicant_id,
        name=await document_names.free_name(
            db, applicant_id, (name or "").strip() or stem.strip() or "Cover letter", limit=letters.NAME_MAX),
        source="upload", text=text, text_hash=digest, storage_path=storage_path, filename=filename[:300],
        status="ready",
    )
    try:
        db.add(row)
        await db.commit()
    except Exception as exc:
        await db.rollback()
        await _remove_file(storage_path)
        if isinstance(exc, IntegrityError) and (same := await queries.by_hash(db, applicant_id, digest)):
            raise _duplicate(same) from exc
        logger.exception("Failed to save a cover letter")
        raise HTTPException(500, "Failed to save the cover letter")
    await db.refresh(row)
    return await letter_writer.view(db, row)


async def _attach_job(db: AsyncSession, applicant_id: uuid.UUID, job_id: uuid.UUID):
    job = await postings.reachable(db, job_id, applicant_id)
    if job is None:
        raise HTTPException(404, "No such job.")
    return job


@router.post("/applicants/{applicant_id}/letters", response_model=Letter, status_code=201)
async def create_letter(
    applicant_id: uuid.UUID,
    body: LetterIn,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> Letter:
    assert_applicant_owns(account, applicant_id)
    await lock_applicant(db, applicant_id)
    if await queries.count_own(db, applicant_id) >= letters.MAX_OWN:
        raise HTTPException(409, f"You can keep {letters.MAX_OWN} letters you typed. Delete one first.")
    company, title = body.company, body.title
    if body.job_id is not None:
        job = await _attach_job(db, applicant_id, body.job_id)
        company, title = company or job.company_name, title or job.title
    row = Cover_Letter(
        id=uuid.uuid4(), applicant_id=applicant_id, source="own", text=body.text,
        name=await document_names.free_name(db, applicant_id, body.name, limit=letters.NAME_MAX),
        job_id=body.job_id, company=company, title=title, status="ready",
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return await letter_writer.view(db, row)


@router.post("/applicants/{applicant_id}/letters/generate", response_model=Letter)
async def generate_letter(
    applicant_id: uuid.UUID,
    body: GenerateIn,
    account: AuthenticatedAccount = Depends(get_current_account),
    llm: LLM = Depends(get_large_llm),
    db: AsyncSession = Depends(get_session),
) -> Letter:
    assert_applicant_owns(account, applicant_id)
    return await generated(db, account, body, llm)


@router.get("/applicants/{applicant_id}/letters/{letter_id}", response_model=Letter)
async def get_letter(
    applicant_id: uuid.UUID,
    letter_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> Letter:
    assert_applicant_owns(account, applicant_id)
    await letter_writer.expire_pending(db, applicant_id)
    await db.commit()
    return await letter_writer.view(db, await _mine(db, applicant_id, letter_id))


@router.patch("/applicants/{applicant_id}/letters/{letter_id}", response_model=Letter)
async def patch_letter(
    applicant_id: uuid.UUID,
    letter_id: uuid.UUID,
    body: LetterPatch,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> Letter:
    assert_applicant_owns(account, applicant_id)
    row = await _mine(db, applicant_id, letter_id)
    sent = body.model_fields_set
    if row.status != "ready" and ({"text", "is_default"} & sent):
        raise HTTPException(409, "This letter is not finished yet.")
    if body.name is not None:
        row.name = body.name
    if body.text is not None and body.text != row.text:
        row.text, row.edited = body.text, True
    if "job_id" in sent:
        if body.job_id is None:
            row.job_id = None
        else:
            job = await _attach_job(db, applicant_id, body.job_id)
            row.job_id, row.company, row.title = job.id, job.company_name, job.title
    if body.is_default is not None:
        if body.is_default:
            # Two letters made default at once would both clear the other and
            # break the one-default index (a 500): they take turns.
            await lock_applicant(db, applicant_id)
            await queries.clear_default(db, applicant_id, besides=row.id)
        row.is_default = body.is_default
    await db.commit()
    await db.refresh(row)
    return await letter_writer.view(db, row)


@router.delete("/applicants/{applicant_id}/letters/{letter_id}", status_code=204)
async def delete_letter(
    applicant_id: uuid.UUID,
    letter_id: uuid.UUID,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> Response:
    assert_applicant_owns(account, applicant_id)
    row = await _mine(db, applicant_id, letter_id)
    storage_path = row.storage_path
    try:
        # A letter still waiting for Claude takes its request with it, or
        # Claude's answer would make a new letter.
        if row.status == "pending" and row.claude_request_id:
            await db.execute(delete(Claude_Request).where(
                Claude_Request.id == row.claude_request_id, Claude_Request.applicant_id == applicant_id))
        await db.delete(row)
        await db.commit()
    except Exception:
        await db.rollback()
        raise HTTPException(500, "Failed to delete the cover letter")
    if storage_path:
        await _remove_file(storage_path)
    return Response(status_code=204)


@router.get("/applicants/{applicant_id}/letters/{letter_id}/download")
async def download_letter(
    applicant_id: uuid.UUID,
    letter_id: uuid.UUID,
    format: Literal["txt", "docx", "pdf", "original"] = Query("txt"),
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> Response:
    assert_applicant_owns(account, applicant_id)
    return await letter_file(db, await _mine(db, applicant_id, letter_id), format)
