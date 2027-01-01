import json
import uuid
from collections.abc import Mapping
from datetime import timedelta

from sqlalchemy import (
    Table,
    delete,
    exists,
    func,
    literal_column,
    or_,
    select,
    text,
    update,
)
from sqlalchemy.dialects.postgresql import JSONB, insert
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncSession

from app.models.application_events import Application_Event
from app.models.applications import Job_Application, Sent_Application
from app.models.built_resume import Built_Resume
from app.models.cover_letters import Cover_Letter
from app.models.dto import job_post_status
from app.models.duplicates import Job_Merge, Job_Merge_Person
from app.models.jobs import Job_Post
from app.models.sent_resume import Sent_Resume
from app.models.tailor_requests import Tailor_Request
from app.models.written_answers import Written_Answer
from app.services.same_application import (
    _FILLING,
    NOTES_MAX,
    joined,
    move_applications,
    move_one,
)

_apps = Job_Application.__table__
_ANSWERS = (Sent_Application.__table__, Written_Answer.__table__)
_NAMED = (
    (Application_Event.__table__, "job_id"), (Cover_Letter.__table__, "job_id"),
    (Sent_Resume.__table__, "job_posting_id"), (Tailor_Request.__table__, "job_posting_id"),
    (Built_Resume.__table__, "job_posting_id"),
)


class CantMerge(Exception):
    pass


async def _locked(db: AsyncSession, *ids: uuid.UUID) -> dict[uuid.UUID, Job_Post]:
    return {row.id: row for row in await db.scalars(
        select(Job_Post).where(Job_Post.id.in_(ids)).order_by(Job_Post.id).with_for_update()
        .execution_options(populate_existing=True))}


async def merge_jobs(db: AsyncSession, keep: uuid.UUID, drop: uuid.UUID, admin: uuid.UUID | None) -> int:
    """Keep one job and close `drop` into it. `admin` is None for the board
    copies pass (`scraper/board_copies.py`)."""
    if keep == drop:
        raise CantMerge("Pick two different jobs.")
    jobs = await _locked(db, keep, drop)
    if len(jobs) < 2:
        raise CantMerge("One of these jobs is gone. Load the page again.")
    kept, dropped = jobs[keep], jobs[drop]
    if kept.company_id or dropped.company_id:
        raise CantMerge("A company's own posting can't be merged.")
    if kept.merged_into or dropped.merged_into:
        raise CantMerge("One of these jobs was already deleted as a duplicate. Load the page again.")
    if kept.added_by_student and not dropped.added_by_student:
        raise CantMerge("Keep the other one. It's on the Jobs page, and this one was added by hand.")
    if kept.status != job_post_status.published and dropped.status == job_post_status.published:
        raise CantMerge("Keep the other one. This posting has closed.")
    if await _being_filled(db, drop, admin):
        raise CantMerge("Someone is applying to that job right now. Try again in an hour.")
    conn = await db.connection()
    merge = await db.scalar(insert(Job_Merge).values(
        kept_id=keep, dropped_id=drop, admin_id=admin, was_status=dropped.status,
        was_closes_at=dropped.closes_at, was_closed_reason=dropped.closed_reason).returning(Job_Merge.id))
    before = await _before(conn, drop, keep)
    if before:
        await db.execute(insert(Job_Merge_Person), [
            {"merge_id": merge, "applicant_id": applicant, "before": rows} for applicant, rows in before.items()])
    moved, _ = await move_applications(conn, drop, keep, everyone=True)
    await db.execute(update(Job_Post).where(Job_Post.id == drop).values(
        merged_into=keep, status=job_post_status.closed, closed_reason="replaced", closes_at=func.now(),
        embedding=None, updated_at=func.now(),
    ).execution_options(synchronize_session=False))
    return moved


async def _being_filled(db: AsyncSession, job_id: uuid.UUID, admin: uuid.UUID | None) -> bool:
    hour_ago = func.now() - timedelta(hours=1)
    sent = Sent_Application
    return await db.scalar(select(exists().where(
        Job_Application.job_id == job_id, Job_Application.applicant_id != admin,
        Job_Application.stage.in_(_FILLING),
        or_(Job_Application.created_at > hour_ago, exists().where(
            sent.applicant_id == Job_Application.applicant_id, sent.job_id == job_id, sent.sent_at > hour_ago)),
    )))


async def _before(conn: AsyncConnection, drop: uuid.UUID, keep: uuid.UUID) -> dict[uuid.UUID, dict]:
    people: dict[uuid.UUID, dict] = {}
    for table, column in _NAMED:
        for applicant, row in await conn.execute(
            select(table.c.applicant_id, table.c.id).where(table.c[column] == drop).order_by(table.c.id)
        ):
            people.setdefault(applicant, {}).setdefault(table.name, []).append(str(row))
    for applicant in await conn.scalars(select(_apps.c.applicant_id).where(_apps.c.job_id == drop)):
        people.setdefault(applicant, {})
    for table in (_apps, *_ANSWERS):
        for applicant, row in await conn.execute(
            select(table.c.applicant_id, literal_column(f"to_jsonb({table.name})", JSONB))
            .where(table.c.applicant_id.in_(people), table.c.job_id.in_((drop, keep)))
        ):
            people[applicant].setdefault(table.name, []).append(row)
    return people


async def restore_job(db: AsyncSession, merge_id: uuid.UUID) -> bool:
    merge = await db.scalar(select(Job_Merge).where(Job_Merge.id == merge_id).with_for_update())
    if merge is None or merge.restored_at:
        return False
    keep, drop = merge.kept_id, merge.dropped_id
    jobs = await _locked(db, keep, drop)
    if jobs[keep].merged_into:
        raise CantMerge("The job you kept was deleted as a duplicate later. Restore that one first.")
    await db.execute(update(Job_Post).where(Job_Post.id == drop).values(
        merged_into=None, status=merge.was_status, closes_at=merge.was_closes_at,
        closed_reason=merge.was_closed_reason, updated_at=func.now(),
    ).execution_options(synchronize_session=False))
    conn = await db.connection()
    for person in (await db.scalars(
        select(Job_Merge_Person).where(Job_Merge_Person.merge_id == merge_id).order_by(Job_Merge_Person.applicant_id)
    )).all():
        await _put_back(conn, person.applicant_id, person.before, drop, keep)
    merge.restored_at = func.now()
    await db.flush()
    return True


async def _rows(conn: AsyncConnection, table: Table, saved: list[dict]) -> list[Mapping]:
    columns = ", ".join(column.name for column in table.c)
    read = text(f"SELECT {columns} FROM jsonb_populate_record(NULL::{table.name}, CAST(:row AS jsonb))").columns(*table.c)
    return [(await conn.execute(read, {"row": json.dumps(row)})).mappings().one() for row in saved]


async def _put_back(
    conn: AsyncConnection, applicant: uuid.UUID, before: dict, drop: uuid.UUID, keep: uuid.UUID
) -> None:
    saved = {row["job_id"]: row for row in await _rows(conn, _apps, before.get(_apps.name, []))}
    was, now = saved.get(drop), saved.get(keep)
    current = (await conn.execute(select(_apps).where(
        _apps.c.applicant_id == applicant, _apps.c.job_id == keep).with_for_update())).mappings().one_or_none()
    if was and current and now is None:
        await move_one(conn, current, None, drop)
    elif was and current:
        await _split(conn, was, now, current)
        for table in _ANSWERS:
            await _split_answers(conn, table, before.get(table.name, []), applicant, drop, keep)
    for table, column in _NAMED:
        ids = [uuid.UUID(row) for row in before.get(table.name, [])]
        if not ids or (table is Application_Event.__table__ and not (was and current)):
            continue
        same_time = {"updated_at": table.c.updated_at} if "updated_at" in table.c else {}
        await conn.execute(update(table).where(table.c.id.in_(ids), table.c[column] == keep).values(
            {column: drop} | same_time))


async def _split(conn: AsyncConnection, was: Mapping, now: Mapping, current: Mapping) -> None:
    made = joined(was, now, now["job_id"])
    made["notes"] = made["notes"] and made["notes"][:NOTES_MAX]
    undo = {column: now[column] for column in made if current[column] == made[column] != now[column]}
    resumes = set(await conn.scalars(select(Sent_Resume.id).where(
        Sent_Resume.id.in_({was["sent_resume_id"], now["sent_resume_id"]} - {None}))))
    if undo.get("sent_resume_id") and undo["sent_resume_id"] not in resumes:
        del undo["sent_resume_id"]
    if undo:
        await conn.execute(update(_apps).where(
            _apps.c.applicant_id == now["applicant_id"], _apps.c.job_id == now["job_id"]).values(undo))
    back = dict(was) | {"sent_resume_id": was["sent_resume_id"] if was["sent_resume_id"] in resumes else None}
    await conn.execute(insert(_apps).values(back).on_conflict_do_nothing())


async def _split_answers(
    conn: AsyncConnection, table: Table, saved: list[dict], applicant: uuid.UUID, drop: uuid.UUID, keep: uuid.UUID
) -> None:
    for row in saved:
        if row["job_id"] == str(drop):
            moved = {column: value for column, value in row.items() if column not in ("job_id", "updated_at")}
            await conn.execute(delete(table).where(
                table.c.applicant_id == applicant, table.c.job_id == keep,
                text(f"to_jsonb({table.name}) @> CAST(:moved AS jsonb)").bindparams(moved=json.dumps(moved))))
    for row in await _rows(conn, table, saved):
        await conn.execute(insert(table).values(dict(row)).on_conflict_do_nothing())
