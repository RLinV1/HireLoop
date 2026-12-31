import uuid

from sqlalchemy import Table, delete, exists, insert, select, update
from sqlalchemy.ext.asyncio import AsyncConnection

from app.models.application_events import Application_Event
from app.models.applications import Job_Application, Sent_Application
from app.models.built_resume import Built_Resume
from app.models.cover_letters import Cover_Letter
from app.models.dto import BEFORE_APPLIED, application_stage
from app.models.sent_resume import Sent_Resume
from app.models.tailor_requests import Tailor_Request
from app.models.written_answers import Written_Answer

NOTES_MAX = 5000
_apps = Job_Application.__table__
_sent = Sent_Application.__table__
_written = Written_Answer.__table__
_built = Built_Resume.__table__
_FILLING = (application_stage.in_progress, application_stage.queued, application_stage.needs_you)
_FURTHEST = [application_stage[name] for name in (
    "skipped", "saved", "in_progress", "queued", "needs_you", "applied", "interviewing", "rejected", "offer")]


def _to(table: Table, column: str, job: uuid.UUID) -> dict:
    return {column: job} | ({"updated_at": table.c.updated_at} if "updated_at" in table.c else {})


async def move_applications(conn: AsyncConnection, old: uuid.UUID, new: uuid.UUID) -> tuple[int, int]:
    rows = (await conn.execute(
        select(_apps)
        .where(_apps.c.job_id.in_((old, new)),
               _apps.c.applicant_id.in_(select(_apps.c.applicant_id).where(_apps.c.job_id == old)))
        .order_by(_apps.c.applicant_id, _apps.c.job_id).with_for_update()
    )).mappings().all()
    on_new = {row["applicant_id"]: row for row in rows if row["job_id"] == new}
    moved, left = 0, []
    for was in (row for row in rows if row["job_id"] == old):
        applicant = was["applicant_id"]
        now = on_new.get(applicant)
        lead, spare = sorted((now or was, was), key=lambda row: _FURTHEST.index(row["stage"]), reverse=True)
        notes = "\n\n".join(dict.fromkeys(filter(None, (lead["notes"], spare["notes"])))) or None
        being_filled = was["stage"] in _FILLING and (now is None or now["stage"] in BEFORE_APPLIED)
        if being_filled or len(notes or "") > NOTES_MAX:
            left.append(applicant)
            continue
        values = {column: lead[column] or spare[column] for column in was} | {"job_id": new, "notes": notes}
        if now is None:
            await conn.execute(insert(_apps).values(values))
        else:
            await conn.execute(update(_apps).where(
                _apps.c.applicant_id == applicant, _apps.c.job_id == new).values(values))
        await _move_answers(conn, applicant, old, new, lead["job_id"])
        events = Application_Event.__table__
        await conn.execute(update(events).where(events.c.applicant_id == applicant, events.c.job_id == old)
                           .values(_to(events, "job_id", new)))
        await conn.execute(delete(_apps).where(_apps.c.applicant_id == applicant, _apps.c.job_id == old))
        moved += 1
    await _move_documents(conn, old, new, left)
    return moved, len(left)


async def _move_answers(
    conn: AsyncConnection, applicant: uuid.UUID, old: uuid.UUID, new: uuid.UUID, lead: uuid.UUID
) -> None:
    drafts = dict((await conn.execute(select(_sent.c.job_id, _sent.c.draft).where(
        _sent.c.applicant_id == applicant, _sent.c.job_id.in_((old, new))))).tuples().all())
    if len(drafts) == 2:
        keep = min(drafts, key=lambda job: (drafts[job], job != lead))
        await conn.execute(delete(_sent).where(
            _sent.c.applicant_id == applicant, _sent.c.job_id == (old if keep == new else new)))
    other = old if lead == new else new
    await conn.execute(delete(_written).where(
        _written.c.applicant_id == applicant, _written.c.job_id == other,
        _written.c.name.in_(select(_written.c.name).where(
            _written.c.applicant_id == applicant, _written.c.job_id == lead))))
    for table in (_sent, _written):
        await conn.execute(update(table).where(table.c.applicant_id == applicant, table.c.job_id == old)
                           .values(_to(table, "job_id", new)))


async def _move_documents(conn: AsyncConnection, old: uuid.UUID, new: uuid.UUID, left: list[uuid.UUID]) -> None:
    for table, column in ((Cover_Letter.__table__, "job_id"), (Sent_Resume.__table__, "job_posting_id"),
                          (Tailor_Request.__table__, "job_posting_id")):
        await conn.execute(update(table).where(table.c[column] == old, table.c.applicant_id.not_in(left))
                           .values(_to(table, column, new)))
    tailored = _built.alias()
    await conn.execute(update(_built).where(
        _built.c.job_posting_id == old, _built.c.applicant_id.not_in(left),
        ~exists().where(tailored.c.job_posting_id == new, tailored.c.applicant_id == _built.c.applicant_id),
    ).values(_to(_built, "job_posting_id", new)))
