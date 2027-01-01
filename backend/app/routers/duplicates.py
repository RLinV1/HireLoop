import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import get_admin, get_current_account
from app.queries import duplicates
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.duplicates import (
    DuplicateOption,
    DuplicatesPage,
    JobIds,
    JobReport,
    JobsClosed,
    JobsMerge,
    JobsMerged,
    Shown,
)
from app.services import duplicate_reports as reports
from app.services.close_jobs import close_jobs, reopen_jobs
from app.services.daily_caps import Capped, take_daily
from app.services.merge_jobs import CantMerge, merge_jobs, restore_job

logger = logging.getLogger(__name__)

router = APIRouter(tags=["duplicates"])

SETTLED = "Someone already looked at that report. Load the page again."


def _applicant(account: AuthenticatedAccount = Depends(get_current_account)) -> AuthenticatedAccount:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only job seekers can report a job here.")
    return account


@router.get("/jobs/{job_id}/duplicates", response_model=list[DuplicateOption])
async def list_options(
    job_id: uuid.UUID,
    q: str = Query("", max_length=200),
    account: AuthenticatedAccount = Depends(_applicant),
    db: AsyncSession = Depends(get_session),
) -> list[DuplicateOption]:
    return await duplicates.list_options(db, account.id, job_id, q)


@router.post("/jobs/{job_id}/duplicates", status_code=status.HTTP_204_NO_CONTENT)
async def post_report(
    job_id: uuid.UUID,
    body: JobReport,
    account: AuthenticatedAccount = Depends(_applicant),
    db: AsyncSession = Depends(get_session),
) -> None:
    await take_daily(db, account.id, Capped.DUPLICATE_REPORT)
    try:
        await reports.report_job(db, account.id, job_id, body)
    except reports.CantReport as why:
        raise HTTPException(status.HTTP_409_CONFLICT, str(why)) from why
    await db.commit()


@router.get("/admin/duplicates", response_model=DuplicatesPage)
async def list_duplicates(
    show: Shown = "open",
    page: int = Query(1, ge=1, le=10_000),
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> DuplicatesPage:
    return DuplicatesPage(
        reports=await duplicates.list_reports(db, page) if show == "open" else [],
        merges=await duplicates.list_deleted(db, page) if show == "deleted" else [],
        counts={"open": await duplicates.count_open(db), "deleted": await duplicates.count_deleted(db)},
        page_size=duplicates.PAGE_SIZE,
    )


@router.post("/admin/duplicates/merge", response_model=JobsMerged)
async def post_merge(
    body: JobsMerge,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> JobsMerged:
    if body.report_id:
        named = await reports.reported_jobs(db, body.report_id)
        if named is None:
            raise HTTPException(status.HTTP_409_CONFLICT, SETTLED)
        if not {body.keep, *body.drop} <= named:
            raise HTTPException(status.HTTP_409_CONFLICT, "Pick only jobs from this report.")
    try:
        moved = sum([await merge_jobs(db, body.keep, drop, admin.id) for drop in dict.fromkeys(body.drop)])
    except CantMerge as why:
        raise HTTPException(status.HTTP_409_CONFLICT, str(why)) from why
    if body.report_id:
        await reports.settle(db, body.report_id, "merged")
    await db.commit()
    logger.info("Admin %s merged jobs %s into %s: %d applications moved", admin.id, body.drop, body.keep, moved)
    return JobsMerged(moved=moved)


@router.post("/admin/duplicates/reports/{report_id}/dismiss", status_code=status.HTTP_204_NO_CONTENT)
async def post_dismiss(
    report_id: uuid.UUID,
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> None:
    if not await reports.settle(db, report_id, "dismissed"):
        raise HTTPException(status.HTTP_409_CONFLICT, SETTLED)
    await db.commit()


@router.post("/admin/duplicates/merges/{merge_id}/restore", status_code=status.HTTP_204_NO_CONTENT)
async def post_restore(
    merge_id: uuid.UUID,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> None:
    try:
        restored = await restore_job(db, merge_id)
    except CantMerge as why:
        raise HTTPException(status.HTTP_409_CONFLICT, str(why)) from why
    if not restored:
        raise HTTPException(status.HTTP_409_CONFLICT, "That job was already restored. Load the page again.")
    await db.commit()
    logger.info("Admin %s restored merge %s", admin.id, merge_id)


@router.post("/admin/jobs/close", response_model=JobsClosed)
async def post_close(
    body: JobIds,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> JobsClosed:
    closed = await close_jobs(db, body.job_ids)
    await db.commit()
    logger.info("Admin %s closed jobs %s", admin.id, closed)
    return JobsClosed(closed=closed)


@router.post("/admin/jobs/reopen", status_code=status.HTTP_204_NO_CONTENT)
async def post_reopen(
    body: JobIds,
    admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> None:
    if not await reopen_jobs(db, body.job_ids):
        raise HTTPException(status.HTTP_409_CONFLICT, "That job is already open. Load the page again.")
    await db.commit()
    logger.info("Admin %s reopened jobs %s", admin.id, body.job_ids)
