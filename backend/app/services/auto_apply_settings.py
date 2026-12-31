"""One applicant's Auto Apply settings, with the defaults when none are saved
(models/auto_apply_settings.py)."""
import uuid

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.auto_apply_settings import Auto_Apply_Settings
from app.schemas.auto_apply_settings import AutoApplySettings


async def read(session: AsyncSession, applicant_id: uuid.UUID) -> AutoApplySettings:
    row = await session.get(Auto_Apply_Settings, applicant_id)
    if row is None:
        return AutoApplySettings()
    return AutoApplySettings(
        enabled=row.agreed_at is not None,
        submit_for_me=row.submit_for_me, tick_terms=row.tick_terms, swipe_deck=row.swipe_deck,
        create_account_for_me=row.create_account_for_me,
        submit_without_review=row.agreed_at is not None,
    )


async def for_extension(session: AsyncSession, applicant_id: uuid.UUID) -> AutoApplySettings:
    saved = await read(session, applicant_id)
    return saved.model_copy(update={"submit_for_me": saved.enabled and saved.submit_for_me})


async def write(session: AsyncSession, applicant_id: uuid.UUID, new: AutoApplySettings) -> AutoApplySettings:
    before = await read(session, applicant_id)
    saved = before.model_copy(update=new.model_dump(exclude_unset=True, exclude={"submit_without_review"}))
    saved.submit_without_review = saved.enabled
    values = saved.model_dump(exclude={"enabled", "submit_without_review"})
    if saved.enabled != before.enabled:
        values["agreed_at"] = func.now() if saved.enabled else None
    await session.execute(
        insert(Auto_Apply_Settings)
        .values(applicant_id=applicant_id, **values)
        .on_conflict_do_update(index_elements=["applicant_id"], set_=values)
    )
    # The router commits (a service never does).
    return saved
