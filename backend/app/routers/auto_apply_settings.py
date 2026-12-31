"""
Settings > Auto Apply and Experimental features: how Auto Apply works for
one applicant. Auto Apply is off until the applicant allows it, and Submit for
Me is on until they turn it off (Raymond, 2026-12-30); the swipe deck is off
until they turn it on.

GET /applicants/{id}/auto-apply/settings
PUT /applicants/{id}/auto-apply/settings   the whole object
"""
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.deps import owned_applicant
from app.schemas.auto_apply_settings import AutoApplySettings
from app.services import auto_apply_settings

router = APIRouter(tags=["auto-apply"])

_PATH = "/applicants/{applicant_id}/auto-apply/settings"


@router.get(_PATH, response_model=AutoApplySettings)
async def read_settings(
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> AutoApplySettings:
    return await auto_apply_settings.read(session, applicant_id)


@router.put(_PATH, response_model=AutoApplySettings)
async def write_settings(
    body: AutoApplySettings,
    applicant_id: uuid.UUID = Depends(owned_applicant),
    session: AsyncSession = Depends(get_session),
) -> AutoApplySettings:
    saved = await auto_apply_settings.write(session, applicant_id, body)
    await session.commit()
    return saved
