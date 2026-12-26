import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import get_admin, get_current_account
from app.models.feedback import Feedback
from app.queries import feedback
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.schemas.feedback import (
    FeedbackDone,
    FeedbackEntry,
    FeedbackPage,
    FeedbackRequest,
    FeedbackStatus,
)
from app.services.daily_caps import Capped, take_daily

router = APIRouter(tags=["feedback"])


@router.post("/feedback", status_code=status.HTTP_204_NO_CONTENT)
async def send_feedback(
    body: FeedbackRequest,
    account: AuthenticatedAccount = Depends(get_current_account),
    db: AsyncSession = Depends(get_session),
) -> None:
    if account.account_type is not AccountType.APPLICANT:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only job seekers can send feedback here.")
    await take_daily(db, account.id, Capped.FEEDBACK)
    db.add(Feedback(applicant_id=account.id, kind=body.kind, message=body.message))
    await db.commit()


@router.get("/admin/feedback", response_model=FeedbackPage)
async def list_feedback(
    show: FeedbackStatus = Query("new", alias="status"),
    page: int = Query(1, ge=1, le=10_000),
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> FeedbackPage:
    rows = await feedback.list_feedback(db, show == "done", page)
    return FeedbackPage(
        entries=[FeedbackEntry(**row._mapping) for row in rows],
        counts=await feedback.count_by_status(db),
        page_size=feedback.PAGE_SIZE,
    )


@router.put("/admin/feedback/{feedback_id}", status_code=status.HTTP_204_NO_CONTENT)
async def mark_feedback(
    feedback_id: uuid.UUID,
    body: FeedbackDone,
    _admin: AuthenticatedAccount = Depends(get_admin),
    db: AsyncSession = Depends(get_session),
) -> None:
    if not await feedback.set_done(db, feedback_id, body.done):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That feedback is gone.")
    await db.commit()
